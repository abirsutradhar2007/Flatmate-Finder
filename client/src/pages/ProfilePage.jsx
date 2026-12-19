import { Camera, Trash } from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import Button from '../components/ui/Button.jsx'
import ErrorMessage from '../components/ui/ErrorMessage.jsx'
import LoadingIndicator from '../components/ui/LoadingIndicator.jsx'
import ProfileAvatar from '../components/ui/ProfileAvatar.jsx'
import SelectInput from '../components/ui/SelectInput.jsx'
import SuccessMessage from '../components/ui/SuccessMessage.jsx'
import TextInput from '../components/ui/TextInput.jsx'
import { useAuth } from '../contexts/authContext.js'
import {
  getMyProfile,
  updateMyAvailability,
  updateMyProfile,
} from '../services/profileService.js'
import { prepareProfilePhoto } from '../utils/imageUtils.js'

const profileFields = [
  'name',
  'age',
  'occupation',
  'city',
  'preferredLocations',
  'budgetMin',
  'budgetMax',
  'foodPreference',
  'smoking',
  'cleanliness',
  'moveInDate',
]

const availabilityOptions = [
  {
    value: 'active',
    label: 'Active',
    description: 'Visible in Discover. You can send and receive new requests.',
  },
  {
    value: 'paused',
    label: 'Paused',
    description: 'Hidden from Discover. You cannot send or receive new requests.',
  },
  {
    value: 'found',
    label: 'Found',
    description: 'Hidden from Discover and unavailable for new requests. Marks that you found a flatmate.',
  },
]

const foodLabels = {
  vegetarian: 'Vegetarian',
  non_vegetarian: 'Non-vegetarian',
  vegan: 'Vegan',
  no_preference: 'No preference',
}

const smokingLabels = {
  yes: 'Smokes',
  no: 'Does not smoke',
  comfortable_with_smokers: 'Comfortable with smokers',
}

const cleanlinessLabels = {
  very_clean: 'Very clean',
  moderate: 'Moderate',
  relaxed: 'Relaxed',
}

function dateInputValue(value) {
  if (!value) {
    return ''
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function profileToFormValues(profile) {
  return {
    name: profile.name ?? '',
    age: String(profile.age ?? ''),
    occupation: profile.occupation ?? '',
    city: profile.city ?? '',
    preferredLocations: Array.isArray(profile.preferredLocations)
      ? [...profile.preferredLocations]
      : [],
    budgetMin: String(profile.budgetMin ?? ''),
    budgetMax: String(profile.budgetMax ?? ''),
    foodPreference: profile.foodPreference ?? '',
    smoking: profile.smoking ?? '',
    cleanliness: profile.cleanliness ?? '',
    moveInDate: dateInputValue(profile.moveInDate),
  }
}

function toProfilePayload(values) {
  return {
    name: values.name.trim(),
    age: Number(values.age),
    occupation: values.occupation.trim(),
    city: values.city.trim().toLowerCase(),
    preferredLocations: values.preferredLocations
      .map((location) => location.trim().toLowerCase()),
    budgetMin: Number(values.budgetMin),
    budgetMax: Number(values.budgetMax),
    foodPreference: values.foodPreference,
    smoking: values.smoking,
    cleanliness: values.cleanliness,
    moveInDate: values.moveInDate,
  }
}

function validateProfile(values) {
  const errors = {}
  const name = values.name.trim()
  const occupation = values.occupation.trim()
  const city = values.city.trim()
  const age = Number(values.age)
  const budgetMin = Number(values.budgetMin)
  const budgetMax = Number(values.budgetMax)

  if (name.length < 2 || name.length > 50) {
    errors.name = 'Name must be between 2 and 50 characters.'
  }
  if (!Number.isInteger(age) || age < 18) {
    errors.age = 'Age must be a whole number of at least 18.'
  }
  if (!occupation || occupation.length > 60) {
    errors.occupation = 'Occupation is required and must be 60 characters or fewer.'
  }
  if (!city) {
    errors.city = 'City is required.'
  }
  if (
    values.preferredLocations.length === 0
    || values.preferredLocations.some((location) => !location.trim())
  ) {
    errors.preferredLocations = 'Add at least one preferred location.'
  }
  if (!Number.isFinite(budgetMin) || budgetMin < 1) {
    errors.budgetMin = 'Minimum budget must be at least 1.'
  }
  if (!Number.isFinite(budgetMax) || budgetMax < 1) {
    errors.budgetMax = 'Maximum budget must be at least 1.'
  } else if (Number.isFinite(budgetMin) && budgetMax < budgetMin) {
    errors.budgetMax = 'Maximum budget must be greater than or equal to minimum budget.'
  }
  if (!Object.hasOwn(foodLabels, values.foodPreference)) {
    errors.foodPreference = 'Choose a food preference.'
  }
  if (!Object.hasOwn(smokingLabels, values.smoking)) {
    errors.smoking = 'Choose a smoking preference.'
  }
  if (!Object.hasOwn(cleanlinessLabels, values.cleanliness)) {
    errors.cleanliness = 'Choose a cleanliness preference.'
  }
  if (!values.moveInDate || Number.isNaN(new Date(`${values.moveInDate}T00:00:00`).getTime())) {
    errors.moveInDate = 'Enter a valid move-in date.'
  }

  return errors
}

function profileFieldErrors(error) {
  const fieldErrors = {}
  if (!Array.isArray(error.details)) {
    return fieldErrors
  }

  for (const issue of error.details) {
    const field = typeof issue.field === 'string' ? issue.field.split('.').pop() : ''
    if (profileFields.includes(field) && typeof issue.message === 'string') {
      fieldErrors[field] = issue.message
    }
  }
  return fieldErrors
}

function formatBudget(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value)
    : 'Not provided'
}

function formatDate(value) {
  const dateValue = dateInputValue(value)
  if (!dateValue) {
    return 'Not provided'
  }
  const [year, month, day] = dateValue.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString()
}

function profileValue(value, labels = {}) {
  return labels[value] ?? value ?? 'Not provided'
}

export default function ProfilePage() {
  const { setVerifiedProfile } = useAuth()
  const [profile, setProfile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [reloadId, setReloadId] = useState(0)
  const [isEditing, setIsEditing] = useState(false)
  const [values, setValues] = useState(null)
  const [locationEntry, setLocationEntry] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [formSuccess, setFormSuccess] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [pendingAvailability, setPendingAvailability] = useState(null)
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [availabilitySuccess, setAvailabilitySuccess] = useState('')
  const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [photoSuccess, setPhotoSuccess] = useState('')
  const submitLock = useRef(false)
  const availabilityLock = useRef(false)
  const photoLock = useRef(false)
  const photoInputRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    getMyProfile({ signal: controller.signal })
      .then((nextProfile) => {
        if (active) {
          setProfile(nextProfile)
          setLoadError(null)
        }
      })
      .catch((error) => {
        if (active && error.code !== 'REQUEST_ABORTED') {
          setLoadError(error)
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [reloadId])

  function retryProfileLoad() {
    setIsLoading(true)
    setLoadError(null)
    setProfile(null)
    setReloadId((current) => current + 1)
  }

  function updateField(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
    const fieldsToClear = field === 'budgetMin' || field === 'budgetMax'
      ? ['budgetMin', 'budgetMax']
      : [field]
    setFieldErrors((current) => {
      const next = { ...current }
      for (const fieldToClear of fieldsToClear) {
        delete next[fieldToClear]
      }
      return next
    })
    setFormError('')
    setFormSuccess('')
  }

  function addPreferredLocation(event) {
    event.preventDefault()
    const location = locationEntry.trim()
    if (!location) {
      setFieldErrors((current) => ({
        ...current,
        preferredLocations: 'Enter a location before adding it.',
      }))
      return
    }
    if (values.preferredLocations.some((item) => item.toLowerCase() === location.toLowerCase())) {
      setFieldErrors((current) => ({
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
    setFieldErrors((current) => ({ ...current, preferredLocations: undefined }))
    setFormError('')
  }

  function removePreferredLocation(locationToRemove) {
    setValues((current) => ({
      ...current,
      preferredLocations: current.preferredLocations.filter(
        (location) => location !== locationToRemove,
      ),
    }))
    setFieldErrors((current) => ({ ...current, preferredLocations: undefined }))
  }

  function startEditing() {
    setValues(profileToFormValues(profile))
    setLocationEntry('')
    setFieldErrors({})
    setFormError('')
    setFormSuccess('')
    setIsEditing(true)
  }

  function cancelEditing() {
    setIsEditing(false)
    setValues(null)
    setLocationEntry('')
    setFieldErrors({})
    setFormError('')
    setFormSuccess('')
  }

  async function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || photoLock.current) {
      return
    }

    photoLock.current = true
    setIsUpdatingPhoto(true)
    setPhotoError('')
    setPhotoSuccess('')
    try {
      const dataUrl = await prepareProfilePhoto(file)
      const updatedProfile = await updateMyProfile({ photoUrl: dataUrl })
      setVerifiedProfile(updatedProfile)
      setProfile(updatedProfile)
      setPhotoSuccess('Your profile photo was updated and is now visible to other users.')
    } catch (error) {
      const detailMessage = Array.isArray(error.details) && error.details[0]?.message
        ? error.details[0].message
        : ''
      if (/unrecognized key.*photoUrl/i.test(detailMessage)) {
        setPhotoError(
          'Your backend server needs a restart to support profile photos. Stop and restart `npm start` in the server folder, then try again.',
        )
      } else {
        setPhotoError(
          detailMessage
            || error.message
            || 'Your profile photo could not be updated. Please try again.',
        )
      }
    } finally {
      photoLock.current = false
      setIsUpdatingPhoto(false)
    }
  }

  async function handlePhotoRemove() {
    if (!profile?.photoUrl || photoLock.current) {
      return
    }

    photoLock.current = true
    setIsUpdatingPhoto(true)
    setPhotoError('')
    setPhotoSuccess('')
    try {
      const updatedProfile = await updateMyProfile({ photoUrl: null })
      setVerifiedProfile(updatedProfile)
      setProfile(updatedProfile)
      setPhotoSuccess('Your profile photo was removed.')
    } catch (error) {
      setPhotoError(error.message || 'Your profile photo could not be removed. Please try again.')
    } finally {
      photoLock.current = false
      setIsUpdatingPhoto(false)
    }
  }

  async function handleProfileSave(event) {
    event.preventDefault()
    if (submitLock.current) {
      return
    }

    const validationErrors = validateProfile(values)
    setFieldErrors(validationErrors)
    setFormError('')
    setFormSuccess('')
    if (Object.keys(validationErrors).length > 0) {
      return
    }

    const payload = toProfilePayload(values)
    const original = toProfilePayload(profileToFormValues(profile))
    const updates = Object.fromEntries(
      profileFields
        .filter((field) => JSON.stringify(payload[field]) !== JSON.stringify(original[field]))
        .map((field) => [field, payload[field]]),
    )

    if (Object.keys(updates).length === 0) {
      setFormSuccess('There are no profile changes to save.')
      return
    }

    submitLock.current = true
    setIsSaving(true)
    try {
      const updatedProfile = await updateMyProfile(updates)
      setVerifiedProfile(updatedProfile)
      setProfile(updatedProfile)
      setValues(profileToFormValues(updatedProfile))
      setIsEditing(false)
      setFormSuccess('Your profile was updated successfully.')
    } catch (error) {
      setFieldErrors(profileFieldErrors(error))
      setFormError(error.message || 'Your profile could not be updated. Please try again.')
    } finally {
      submitLock.current = false
      setIsSaving(false)
    }
  }

  function chooseAvailability(status) {
    if (
      isUpdatingAvailability
      || isSaving
      || status === profile.availabilityStatus
    ) {
      return
    }
    setAvailabilityError('')
    setAvailabilitySuccess('')
    if (status === 'paused' || status === 'found') {
      setPendingAvailability(status)
      return
    }
    void updateAvailability(status)
  }

  async function updateAvailability(status) {
    if (availabilityLock.current) {
      return
    }

    availabilityLock.current = true
    setPendingAvailability(null)
    setIsUpdatingAvailability(true)
    setAvailabilityError('')
    setAvailabilitySuccess('')
    try {
      const result = await updateMyAvailability(status)
      setProfile((current) => ({
        ...current,
        availabilityStatus: result.availabilityStatus,
      }))

      try {
        const refreshedProfile = await getMyProfile()
        setVerifiedProfile(refreshedProfile)
        setProfile(refreshedProfile)
      } catch (error) {
        setAvailabilityError(
          `Availability was updated, but the profile could not be refreshed. ${error.message || 'Try refreshing the page.'}`,
        )
      }

      const cancellationSummary = result.cancelledRequests > 0
        ? ` ${result.cancelledRequests} pending request${result.cancelledRequests === 1 ? '' : 's'} cancelled.`
        : ''
      setAvailabilitySuccess(
        `Availability updated to ${status}.` + cancellationSummary,
      )
    } catch (error) {
      setAvailabilityError(error.message || 'Availability could not be updated. Please try again.')
    } finally {
      availabilityLock.current = false
      setIsUpdatingAvailability(false)
    }
  }

  if (isLoading) {
    return <LoadingIndicator fullScreen={false} label="Loading your profile..." />
  }

  if (loadError || !profile) {
    return (
      <section className="space-y-4">
        <ErrorMessage>{loadError?.message || 'Your profile could not be loaded.'}</ErrorMessage>
        <Button onClick={retryProfileLoad} variant="outline">Try again</Button>
      </section>
    )
  }

  const currentAvailability = availabilityOptions.find(
    (option) => option.value === profile.availabilityStatus,
  )

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-text-secondary">
            Your account
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-accent sm:text-4xl">Your profile</h1>
          <p className="max-w-2xl text-base leading-7 text-text-secondary">
            Keep your flatmate preferences current and manage your discoverability.
          </p>
        </div>
        {!isEditing && (
          <Button onClick={startEditing} variant="outline">Edit profile</Button>
        )}
      </header>

      <section
        aria-labelledby="profile-photo-heading"
        className="rounded-card border border-accent/10 bg-white/85 p-5 shadow-panel sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <ProfileAvatar
            className="self-start"
            name={profile.name}
            size="xl"
            src={profile.photoUrl}
          />

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h2 className="text-lg font-bold text-accent" id="profile-photo-heading">
                Profile photo
              </h2>
              <p className="mt-1 text-sm leading-6 text-text-secondary">
                Upload a clear photo so other flatmates recognize you across Discover, Requests, Matches, and Chats. JPEG, PNG, or WebP up to 5 MB.
              </p>
            </div>

            <input
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose profile photo file"
              className="sr-only"
              onChange={handlePhotoChange}
              ref={photoInputRef}
              type="file"
            />

            <div className="flex flex-wrap gap-2">
              <Button
                className="gap-2"
                disabled={isUpdatingPhoto}
                onClick={() => photoInputRef.current?.click()}
                type="button"
              >
                <Camera aria-hidden="true" size={17} weight="bold" />
                <span>
                  {isUpdatingPhoto
                    ? 'Updating photo...'
                    : profile.photoUrl
                      ? 'Change photo'
                      : 'Upload photo'}
                </span>
              </Button>
              {profile.photoUrl && (
                <Button
                  className="gap-2"
                  disabled={isUpdatingPhoto}
                  onClick={handlePhotoRemove}
                  type="button"
                  variant="outline"
                >
                  <Trash aria-hidden="true" size={17} weight="duotone" />
                  <span>Remove photo</span>
                </Button>
              )}
            </div>

            {photoError && <ErrorMessage>{photoError}</ErrorMessage>}
            {photoSuccess && <SuccessMessage>{photoSuccess}</SuccessMessage>}
          </div>
        </div>
      </section>

      {isEditing ? (
        <form
          className="grid gap-7 rounded-card border border-accent/10 bg-white/80 p-5 shadow-panel sm:p-8"
          noValidate
          onSubmit={handleProfileSave}
        >
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          {formSuccess && <SuccessMessage>{formSuccess}</SuccessMessage>}

          <fieldset className="grid gap-5 sm:grid-cols-2">
            <legend className="mb-4 text-lg font-bold text-accent">About you</legend>
            <TextInput
              autoComplete="name"
              error={fieldErrors.name}
              label="Name"
              maxLength={50}
              onChange={(event) => updateField('name', event.target.value)}
              required
              value={values.name}
            />
            <TextInput
              error={fieldErrors.age}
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
              error={fieldErrors.occupation}
              label="Occupation"
              maxLength={60}
              onChange={(event) => updateField('occupation', event.target.value)}
              required
              value={values.occupation}
            />
            <TextInput
              autoComplete="address-level2"
              error={fieldErrors.city}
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
                  error={fieldErrors.preferredLocations}
                  id="profile-location-entry"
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
              <ul aria-label="Preferred locations" className="flex flex-wrap gap-2">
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
              error={fieldErrors.budgetMin}
              label="Minimum monthly budget"
              min="1"
              onChange={(event) => updateField('budgetMin', event.target.value)}
              required
              step="any"
              type="number"
              value={values.budgetMin}
            />
            <TextInput
              error={fieldErrors.budgetMax}
              label="Maximum monthly budget"
              min="1"
              onChange={(event) => updateField('budgetMax', event.target.value)}
              required
              step="any"
              type="number"
              value={values.budgetMax}
            />
            <SelectInput
              error={fieldErrors.foodPreference}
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
              error={fieldErrors.smoking}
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
              error={fieldErrors.cleanliness}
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
              error={fieldErrors.moveInDate}
              label="Move-in date"
              onChange={(event) => updateField('moveInDate', event.target.value)}
              required
              type="date"
              value={values.moveInDate}
            />
          </fieldset>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="w-full sm:w-auto" disabled={isSaving} type="submit">
              {isSaving ? 'Saving profile...' : 'Save changes'}
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={isSaving}
              onClick={cancelEditing}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <>
          {formSuccess && <SuccessMessage>{formSuccess}</SuccessMessage>}
          {formError && <ErrorMessage>{formError}</ErrorMessage>}
          <section aria-labelledby="profile-details-heading" className="space-y-4">
            <h2 className="text-xl font-bold text-accent" id="profile-details-heading">
              Profile details
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ['Name', profile.name],
                ['Age', profile.age],
                ['Occupation', profile.occupation],
                ['City', profile.city],
                ['Minimum monthly budget', formatBudget(profile.budgetMin)],
                ['Maximum monthly budget', formatBudget(profile.budgetMax)],
                ['Food preference', profileValue(profile.foodPreference, foodLabels)],
                ['Smoking preference', profileValue(profile.smoking, smokingLabels)],
                ['Cleanliness', profileValue(profile.cleanliness, cleanlinessLabels)],
                ['Move-in date', formatDate(profile.moveInDate)],
              ].map(([label, value]) => (
                <div className="rounded-card border border-accent/10 bg-white p-4 shadow-panel" key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words font-semibold text-text-primary">
                    {value ?? 'Not provided'}
                  </dd>
                </div>
              ))}
              <div className="rounded-card border border-accent/10 bg-white p-4 shadow-panel sm:col-span-2 lg:col-span-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                  Preferred locations
                </dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {profile.preferredLocations?.length > 0
                    ? profile.preferredLocations.map((location) => (
                      <span
                        className="rounded-full bg-surface px-3 py-1 text-sm font-medium text-accent"
                        key={location}
                      >
                        {location}
                      </span>
                    ))
                    : 'Not provided'}
                </dd>
              </div>
            </dl>
          </section>
        </>
      )}

      <section aria-labelledby="availability-heading" className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-accent" id="availability-heading">
            Profile availability
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            Current status:{' '}
            <span className="font-bold text-accent">
              {currentAvailability?.label ?? 'Unknown'}
            </span>
          </p>
        </div>

        {availabilityError && <ErrorMessage>{availabilityError}</ErrorMessage>}
        {availabilitySuccess && <SuccessMessage>{availabilitySuccess}</SuccessMessage>}
        {isUpdatingAvailability && (
          <LoadingIndicator fullScreen={false} label="Updating availability..." />
        )}

        <div className="grid gap-3 md:grid-cols-3">
          {availabilityOptions.map((option) => (
            <article
              className={`grid content-start gap-3 rounded-card border p-4 ${
                profile.availabilityStatus === option.value
                  ? 'border-accent bg-primary'
                  : 'border-accent/15 bg-white'
              }`}
              key={option.value}
            >
              <div>
                <h3 className="font-bold text-accent">{option.label}</h3>
                <p className="mt-1 text-sm leading-6 text-text-secondary">{option.description}</p>
                {option.value !== 'active' && (
                  <p className="mt-2 text-xs leading-5 text-text-secondary">
                    Accepted connections and existing conversations remain available.
                  </p>
                )}
              </div>
              <Button
                aria-pressed={profile.availabilityStatus === option.value}
                className="w-full"
                disabled={
                  profile.availabilityStatus === option.value
                  || isUpdatingAvailability
                  || isSaving
                }
                onClick={() => chooseAvailability(option.value)}
                variant={option.value === 'found' ? 'secondary' : 'outline'}
              >
                {profile.availabilityStatus === option.value
                  ? 'Current status'
                  : option.value === 'found'
                    ? 'Mark as found'
                    : option.value === 'paused'
                      ? 'Pause profile'
                      : 'Reactivate profile'}
              </Button>
            </article>
          ))}
        </div>
      </section>

      {pendingAvailability && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-accent/40 p-4">
          <section
            aria-describedby="availability-confirmation-description"
            aria-labelledby="availability-confirmation-title"
            aria-modal="true"
            className="w-full max-w-lg space-y-4 rounded-card bg-white p-5 shadow-panel sm:p-7"
            role="alertdialog"
          >
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-accent" id="availability-confirmation-title">
                {pendingAvailability === 'found' ? 'Mark profile as found?' : 'Pause your profile?'}
              </h2>
              <p className="text-sm leading-6 text-text-secondary" id="availability-confirmation-description">
                Your profile will be hidden from Discover and you will not be able to send or receive new requests.
                Pending requests involving you will be cancelled automatically. Accepted connections and existing
                conversations will remain unchanged.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                disabled={isUpdatingAvailability}
                onClick={() => setPendingAvailability(null)}
                type="button"
                variant="outline"
              >
                Keep current status
              </Button>
              <Button
                disabled={isUpdatingAvailability}
                onClick={() => void updateAvailability(pendingAvailability)}
                type="button"
              >
                {isUpdatingAvailability
                  ? 'Updating...'
                  : pendingAvailability === 'found'
                    ? 'Confirm found'
                    : 'Confirm pause'}
              </Button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
