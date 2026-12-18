import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import SelectInput from '../components/ui/SelectInput.jsx'
import TextInput from '../components/ui/TextInput.jsx'
import { useAuth } from '../contexts/authContext.js'
import { createMyProfile } from '../services/profileService.js'

const initialForm = {
  name: '',
  age: '',
  occupation: '',
  city: '',
  preferredLocations: [],
  budgetMin: '',
  budgetMax: '',
  foodPreference: '',
  smoking: '',
  cleanliness: '',
  moveInDate: '',
}

function validateProfile(values) {
  const errors = {}
  const name = values.name.trim()
  const occupation = values.occupation.trim()
  const city = values.city.trim()
  const age = Number(values.age)
  const budgetMin = Number(values.budgetMin)
  const budgetMax = Number(values.budgetMax)

  if (!name) {
    errors.name = 'Name is required.'
  } else if (name.length < 2 || name.length > 50) {
    errors.name = 'Name must be between 2 and 50 characters.'
  }

  if (!values.age) {
    errors.age = 'Age is required.'
  } else if (!Number.isInteger(age) || age < 18) {
    errors.age = 'Age must be a whole number of at least 18.'
  }

  if (!occupation) {
    errors.occupation = 'Occupation is required.'
  } else if (occupation.length > 60) {
    errors.occupation = 'Occupation must be 60 characters or fewer.'
  }

  if (!city) {
    errors.city = 'City is required.'
  }

  if (values.preferredLocations.length === 0) {
    errors.preferredLocations = 'Add at least one preferred location.'
  }

  if (!values.budgetMin) {
    errors.budgetMin = 'Minimum budget is required.'
  } else if (!Number.isFinite(budgetMin) || budgetMin < 1) {
    errors.budgetMin = 'Minimum budget must be at least 1.'
  }

  if (!values.budgetMax) {
    errors.budgetMax = 'Maximum budget is required.'
  } else if (!Number.isFinite(budgetMax) || budgetMax < 1) {
    errors.budgetMax = 'Maximum budget must be at least 1.'
  } else if (Number.isFinite(budgetMin) && budgetMax < budgetMin) {
    errors.budgetMax = 'Maximum budget must be greater than or equal to minimum budget.'
  }

  if (!['vegetarian', 'non_vegetarian', 'vegan', 'no_preference'].includes(values.foodPreference)) {
    errors.foodPreference = 'Choose a food preference.'
  }

  if (!['yes', 'no', 'comfortable_with_smokers'].includes(values.smoking)) {
    errors.smoking = 'Choose a smoking preference.'
  }

  if (!['very_clean', 'moderate', 'relaxed'].includes(values.cleanliness)) {
    errors.cleanliness = 'Choose a cleanliness preference.'
  }

  if (!values.moveInDate || Number.isNaN(new Date(`${values.moveInDate}T00:00:00`).getTime())) {
    errors.moveInDate = 'Enter a valid move-in date.'
  }

  return errors
}

export default function OnboardingPage() {
  const navigate = useNavigate()
  const { setVerifiedProfile } = useAuth()
  const [values, setValues] = useState(initialForm)
  const [locationEntry, setLocationEntry] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submitLock = useRef(false)

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    const fieldsToClear = field === 'budgetMin' || field === 'budgetMax'
      ? ['budgetMin', 'budgetMax']
      : [field]
    setErrors((current) => {
      const next = { ...current }
      for (const fieldToClear of fieldsToClear) {
        delete next[fieldToClear]
      }
      return next
    })
    setFormError('')
  }

  function addPreferredLocation(event) {
    event.preventDefault()
    const location = locationEntry.trim()
    if (!location) {
      setErrors((current) => ({
        ...current,
        preferredLocations: 'Enter a location before adding it.',
      }))
      return
    }

    if (values.preferredLocations.some((item) => item.toLowerCase() === location.toLowerCase())) {
      setErrors((current) => ({
        ...current,
        preferredLocations: 'That location has already been added.',
      }))
      return
    }

    setValues((current) => ({
      ...current,
      preferredLocations: [...current.preferredLocations, location],
    }))
    setLocationEntry('')
    setErrors((current) => ({ ...current, preferredLocations: undefined }))
    setFormError('')
  }

  function removePreferredLocation(locationToRemove) {
    setValues((current) => ({
      ...current,
      preferredLocations: current.preferredLocations.filter(
        (location) => location !== locationToRemove,
      ),
    }))
    setErrors((current) => ({ ...current, preferredLocations: undefined }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLock.current) {
      return
    }

    const validationErrors = validateProfile(values)
    setErrors(validationErrors)
    setFormError('')
    if (Object.keys(validationErrors).length > 0) {
      return
    }

    submitLock.current = true
    setIsSubmitting(true)

    const profileData = {
      name: values.name.trim(),
      age: Number(values.age),
      occupation: values.occupation.trim(),
      city: values.city.trim(),
      preferredLocations: values.preferredLocations.map((location) => location.trim()),
      budgetMin: Number(values.budgetMin),
      budgetMax: Number(values.budgetMax),
      foodPreference: values.foodPreference,
      smoking: values.smoking,
      cleanliness: values.cleanliness,
      moveInDate: values.moveInDate,
    }

    try {
      const createdProfile = await createMyProfile(profileData)
      setVerifiedProfile(createdProfile)
      navigate('/discover', {
        replace: true,
        state: { success: 'Your profile was created successfully.' },
      })
    } catch (error) {
      setFormError(error.message || 'Your profile could not be saved. Please try again.')
    } finally {
      submitLock.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <section className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
          Get started
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">
          Create your profile
        </h1>
        <p className="max-w-2xl text-base leading-7 text-text-secondary">
          Share the basics so we can help you find a compatible flatmate.
        </p>
      </header>

      {formError && <ErrorMessage>{formError}</ErrorMessage>}

      <form
        className="grid gap-7 rounded-card border border-accent/10 bg-white/80 p-5 shadow-panel sm:p-8"
        noValidate
        onSubmit={handleSubmit}
      >
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-bold text-accent">About you</legend>
          <TextInput
            autoComplete="name"
            error={errors.name}
            label="Name"
            maxLength={50}
            onChange={(event) => updateField('name', event.target.value)}
            required
            value={values.name}
          />
          <TextInput
            error={errors.age}
            label="Age"
            min="18"
            onChange={(event) => updateField('age', event.target.value)}
            required
            step="1"
            type="number"
            value={values.age}
          />
          <TextInput
            autoComplete="organization-title"
            error={errors.occupation}
            label="Occupation"
            maxLength={60}
            onChange={(event) => updateField('occupation', event.target.value)}
            required
            value={values.occupation}
          />
          <TextInput
            autoComplete="address-level2"
            error={errors.city}
            label="City"
            onChange={(event) => updateField('city', event.target.value)}
            required
            value={values.city}
          />
        </fieldset>

        <fieldset className="grid gap-4">
          <legend className="mb-2 text-lg font-bold text-accent">Preferred locations</legend>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <TextInput
                error={errors.preferredLocations}
                id="preferred-location-entry"
                label="Add a location"
                onChange={(event) => setLocationEntry(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    addPreferredLocation(event)
                  }
                }}
                value={locationEntry}
              />
            </div>
            <Button className="sm:mb-0.5" onClick={addPreferredLocation} variant="secondary">
              Add location
            </Button>
          </div>
          {values.preferredLocations.length > 0 && (
            <ul aria-label="Added preferred locations" className="flex flex-wrap gap-2">
              {values.preferredLocations.map((location) => (
                <li
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-3 py-1.5 text-sm font-medium text-accent"
                  key={location}
                >
                  {location}
                  <button
                    aria-label={`Remove ${location}`}
                    className="rounded-full px-1 font-bold text-accent hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    onClick={() => removePreferredLocation(location)}
                    type="button"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-bold text-accent">Budget and lifestyle</legend>
          <TextInput
            error={errors.budgetMin}
            label="Minimum monthly budget"
            min="1"
            onChange={(event) => updateField('budgetMin', event.target.value)}
            required
            step="any"
            type="number"
            value={values.budgetMin}
          />
          <TextInput
            error={errors.budgetMax}
            label="Maximum monthly budget"
            min="1"
            onChange={(event) => updateField('budgetMax', event.target.value)}
            required
            step="any"
            type="number"
            value={values.budgetMax}
          />
          <SelectInput
            error={errors.foodPreference}
            label="Food preference"
            onChange={(event) => updateField('foodPreference', event.target.value)}
            required
            value={values.foodPreference}
          >
            <option value="">Select a preference</option>
            <option value="vegetarian">Vegetarian</option>
            <option value="non_vegetarian">Non-vegetarian</option>
            <option value="vegan">Vegan</option>
            <option value="no_preference">No preference</option>
          </SelectInput>
          <SelectInput
            error={errors.smoking}
            label="Smoking preference"
            onChange={(event) => updateField('smoking', event.target.value)}
            required
            value={values.smoking}
          >
            <option value="">Select a preference</option>
            <option value="yes">I smoke</option>
            <option value="no">I do not smoke</option>
            <option value="comfortable_with_smokers">Comfortable with smokers</option>
          </SelectInput>
          <SelectInput
            error={errors.cleanliness}
            label="Cleanliness"
            onChange={(event) => updateField('cleanliness', event.target.value)}
            required
            value={values.cleanliness}
          >
            <option value="">Select a preference</option>
            <option value="very_clean">Very clean</option>
            <option value="moderate">Moderate</option>
            <option value="relaxed">Relaxed</option>
          </SelectInput>
          <TextInput
            error={errors.moveInDate}
            label="Move-in date"
            onChange={(event) => updateField('moveInDate', event.target.value)}
            required
            type="date"
            value={values.moveInDate}
          />
        </fieldset>

        <Button className="w-full sm:w-auto sm:justify-self-start" disabled={isSubmitting} type="submit">
          {isSubmitting ? 'Saving profile...' : 'Create profile'}
        </Button>
      </form>
    </section>
  )
}
