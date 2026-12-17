function roundToOneDecimal(value) {
  return Math.round(value * 10) / 10
}

function normalizeLocation(location) {
  return typeof location === 'string' ? location.trim().toLowerCase() : ''
}

function normalizePreference(preference) {
  return typeof preference === 'string' ? preference.trim().toLowerCase() : ''
}

export function calculateBudgetScore(userA, userB) {
  const minA = Number(userA.budgetMin)
  const maxA = Number(userA.budgetMax)
  const minB = Number(userB.budgetMin)
  const maxB = Number(userB.budgetMax)

  if (![minA, maxA, minB, maxB].every(Number.isFinite)) {
    return 0
  }

  if (minA <= maxB && minB <= maxA) {
    return 100
  }

  const gap = maxA < minB ? minB - maxA : minA - maxB
  const averageMaximumBudget = (maxA + maxB) / 2
  if (averageMaximumBudget <= 0) {
    return 0
  }

  const score = 100 * (1 - gap / averageMaximumBudget)
  return roundToOneDecimal(Math.min(100, Math.max(0, score)))
}

export function calculateLocationScore(userA, userB) {
  const locationsA = new Set((userA.preferredLocations ?? []).map(normalizeLocation))
  const hasSharedPreference = (userB.preferredLocations ?? [])
    .map(normalizeLocation)
    .some((location) => location && locationsA.has(location))

  if (hasSharedPreference) {
    return 100
  }

  const cityA = normalizeLocation(userA.city)
  const cityB = normalizeLocation(userB.city)
  return cityA && cityA === cityB ? 50 : 0
}

function foodCompatibility(foodA, foodB) {
  const preferenceA = normalizePreference(foodA)
  const preferenceB = normalizePreference(foodB)
  return preferenceA === 'no_preference'
    || preferenceB === 'no_preference'
    || (preferenceA !== '' && preferenceA === preferenceB)
}

function smokingCompatibility(smokingA, smokingB) {
  const preferenceA = normalizePreference(smokingA)
  const preferenceB = normalizePreference(smokingB)

  return (preferenceA !== '' && preferenceA === preferenceB)
    || preferenceA === 'comfortable_with_smokers'
    || preferenceB === 'comfortable_with_smokers'
}

function cleanlinessCompatibility(cleanlinessA, cleanlinessB) {
  const preferenceA = normalizePreference(cleanlinessA)
  const preferenceB = normalizePreference(cleanlinessB)

  if (!preferenceA || !preferenceB) {
    return 0
  }
  if (preferenceA === preferenceB) {
    return 100
  }

  const partialMatches = new Set([
    'moderate:very_clean',
    'moderate:relaxed',
  ])
  return partialMatches.has([preferenceA, preferenceB].sort().join(':')) ? 50 : 0
}

export function calculateLifestyleScore(userA, userB) {
  const compatibilityTotal = [
    foodCompatibility(userA.foodPreference, userB.foodPreference) ? 100 : 0,
    smokingCompatibility(userA.smoking, userB.smoking) ? 100 : 0,
    cleanlinessCompatibility(userA.cleanliness, userB.cleanliness),
  ].reduce((total, score) => total + score, 0)

  return roundToOneDecimal(compatibilityTotal / 3)
}

export function calculateCompatibility(userA, userB) {
  const budgetScore = calculateBudgetScore(userA, userB)
  const locationScore = calculateLocationScore(userA, userB)
  const lifestyleScore = calculateLifestyleScore(userA, userB)
  const totalScore = roundToOneDecimal(
    budgetScore * 0.4 + locationScore * 0.3 + lifestyleScore * 0.3,
  )

  const budgetExplanation = budgetScore === 100
    ? 'Your monthly budgets overlap.'
    : `Your monthly budgets are separated by ${Math.abs(
      userA.budgetMax < userB.budgetMin
        ? userB.budgetMin - userA.budgetMax
        : userA.budgetMin - userB.budgetMax,
    )}.`
  const locationExplanation = locationScore === 100
    ? 'You share a preferred location.'
    : locationScore === 50
      ? 'You are looking in the same city.'
      : 'You do not share a preferred location or city.'
  const lifestyleExplanation = `Your lifestyle compatibility is ${lifestyleScore} out of 100.`

  return {
    budgetScore,
    locationScore,
    lifestyleScore,
    totalScore,
    explanations: {
      budget: budgetExplanation,
      location: locationExplanation,
      lifestyle: lifestyleExplanation,
    },
  }
}