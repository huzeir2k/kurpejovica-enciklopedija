<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { familyService } from '@/services/familyService'
import api from '@/services/api'
import { relationshipLabel } from '@/utils/relationshipLabel'
import PageHeader from '@/components/PageHeader.vue'
import FormInput from '@/components/FormInput.vue'
import FormTextarea from '@/components/FormTextarea.vue'
import Button from '@/components/Button.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import ImageGallery from '@/components/ImageGallery.vue'
import ImageUploader from '@/components/ImageUploader.vue'
import ImageEditor from '@/components/ImageEditor.vue'

/**
 * COMPOSITION API USAGE
 */

const route = useRoute()
const { canEdit, isAdmin } = useAuth()

/**
 * REACTIVE STATE
 */

/**
 * familyMember: Current member data being edited
 * 
 * Object containing:
 * - id: Unique identifier
 * - name: Member's full name
 * - birthYear: Birth year (nullable)
 * - deathYear: Death year (nullable)
 * - birthPlace: Birth location
 * - occupation: Profession/occupation
 * - shortBio: Short biography excerpt
 * 
 * Loaded on component mount from API
 */
const familyMember = ref(null)

/**
 * images: Family member's image gallery
 * 
 * Array of image objects with:
 * - id: Unique identifier
 * - url: Image URL path
 * - caption: Caption text
 * - alt_text: Accessibility text
 * - display_width: CSS width for display
 * 
 * The backend accepts up to 10 per member
 * Refreshed after image upload/delete
 */
const images = ref([])

/**
 * loading: Initial page load state
 * true while fetching member data
 * false when data loaded or error occurs
 */
const loading = ref(false)

/**
 * editing: Active edit mode
 * true when form is being modified
 * Used to show save/cancel buttons
 */
const editing = ref(false)

/**
 * editForm: Form data for member editing
 * 
 * Contains editable fields:
 * - name: Member's name
 * - birthYear: Birth year
 * - deathYear: Death year
 * - birthPlace: Birth location
 * - occupation: Profession
 * - shortBio: Short biography
 * 
 * Synced with familyMember data when editing starts
 * Posted to API when saved
 */
const editForm = ref({
  name: '',
  birthYear: '',
  deathYear: '',
  birthPlace: '',
  occupation: '',
  shortBio: ''
})

/**
 * alertMessage: Alert message display state
 * 
 * Object with:
 * - type: 'success', 'error', 'info'
 * - message: Message text
 * - visible: Show/hide alert
 * 
 * Auto-hides after 5 seconds
 */
const alertMessage = ref({
  type: 'info',
  message: '',
  visible: false
})

/**
 * FUNCTIONS
 */

/**
 * Show temporary alert message
 * Automatically hides after 5 seconds
 * 
 * @param {string} type - 'success', 'error', or 'info'
 * @param {string} message - Alert text to display
 */
function showAlert(type, message) {
  alertMessage.value = { type, message, visible: true }
  setTimeout(() => {
    alertMessage.value.visible = false
  }, 5000)
}

/**
 * Convert an API member (snake_case) to the shape used on this page
 */
function fromApi(member) {
  return {
    id: member.id,
    name: member.name,
    birthYear: member.birth_year,
    deathYear: member.death_year,
    birthPlace: member.birth_place,
    occupation: member.occupation,
    shortBio: member.short_bio,
  }
}

/**
 * Convert form values to the API shape; blank optional fields become null
 */
function toApi(form) {
  return {
    name: form.name.trim(),
    birth_year: form.birthYear ? Number(form.birthYear) : null,
    death_year: form.deathYear ? Number(form.deathYear) : null,
    birth_place: form.birthPlace.trim() || null,
    occupation: form.occupation.trim() || null,
    short_bio: form.shortBio.trim() || null,
  }
}

/**
 * Start editing member details
 * Populates editForm with current member data
 * Shows form inputs for editing
 */
function startEdit() {
  editForm.value = {
    name: familyMember.value.name,
    birthYear: familyMember.value.birthYear || '',
    deathYear: familyMember.value.deathYear || '',
    birthPlace: familyMember.value.birthPlace || '',
    occupation: familyMember.value.occupation || '',
    shortBio: familyMember.value.shortBio || ''
  }
  editing.value = true
}

/**
 * Cancel editing
 * Discards any changes and hides form
 */
function cancelEdit() {
  editing.value = false
}

/**
 * Save member changes to backend
 * 
 * Process:
 * 1. Submit editForm data to API
 * 2. Update familyMember with response
 * 3. Show success message
 * 4. Close editing mode
 * 
 * Error Handling:
 * - Shows error alert if save fails
 * - Keeps editing mode open for retry
 * 
 * @async
 */
async function saveMember() {
  try {
    const updated = await familyService.updateFamilyMember(
      route.params.id,
      toApi(editForm.value)
    )
    familyMember.value = fromApi(updated)
    editing.value = false
    showAlert('success', 'Family member updated successfully!')
  } catch (error) {
    console.error('Error saving member:', error)
    const { details, error: message } = error.response?.data || {}
    showAlert('error', details?.join(', ') || message || 'Failed to save changes. Please try again.')
  }
}

/**
 * Refresh image gallery
 * Called after image upload or deletion
 * 
 * Fetches latest image list from API
 * 
 * @async
 */
async function refreshImages() {
  try {
    const response = await api.get(`/images/member/${route.params.id}`)
    images.value = response.data.images || []
  } catch (err) {
    console.error('Failed to refresh images:', err)
  }
}

/**
 * Handle image upload success
 * Called by ImageUploader component after successful upload
 * 
 * @async
 */
async function handleImageUpload() {
  showAlert('success', 'Image uploaded successfully!')
  await refreshImages()
}

/**
 * Show another photo in the infobox on the member's page
 */
async function choosePortrait(image) {
  try {
    await api.put(`/images/${image.id}`, { is_primary: true, family_member_id: familyMember.value.id })
    showAlert('success', 'Portrait changed.')
    await refreshImages()
  } catch (error) {
    showAlert('error', error.response?.data?.error || 'Failed to change the portrait.')
  }
}

/**
 * Handle image deletion
 * Called by ImageGallery component
 * 
 * Process:
 * 1. Delete image via API
 * 2. Refresh image gallery
 * 3. Show confirmation message
 * 
 * @async
 * @param {Object} image - Image to delete
 */
async function handleImageDelete(image) {
  if (!confirm('Are you sure you want to delete this image?')) return

  try {
    await api.delete(`/images/${image.id}`)
    showAlert('success', 'Image deleted successfully!')
    await refreshImages()
  } catch (error) {
    console.error('Error deleting image:', error)
    showAlert('error', 'Failed to delete image.')
  }
}

/** People related to this member; relationship_type is what they are to them */
const relationships = ref([])

/**
 * Remove a relationship entered by mistake
 *
 * @param {Object} relative - Entry from relationships
 */
async function removeRelationship(relative) {
  const label = relationshipLabel(relative.relationship_type)
  if (!confirm(`Remove ${relative.name} as ${label} of ${familyMember.value.name}?`)) return

  try {
    await familyService.deleteFamilyRelationship(familyMember.value.id, relative.relationship_id)
    relationships.value = relationships.value.filter(r => r !== relative)
    showAlert('success', 'Relationship removed.')
  } catch (error) {
    showAlert('error', error.response?.data?.error || 'Failed to remove relationship.')
  }
}

/** Image open in the editor, or null */
const editingImage = ref(null)

/**
 * LIFECYCLE HOOKS
 */

/**
 * On Component Mount
 * 
 * Fetches member data if edit permission granted
 * 
 * Process:
 * 1. Check edit permission
 * 2. Show loading spinner
 * 3. Fetch member data from API
 * 4. Fetch member's images
 * 5. Hide spinner when complete
 * 
 * @async
 */
onMounted(async () => {
  if (!canEdit.value) return
  
  loading.value = true
  try {
    // Fetch member details
    const member = await familyService.getFamilyMember(route.params.id)
    familyMember.value = fromApi(member)
    relationships.value = member.relationships

    // Fetch member's images
    await refreshImages()
  } catch (error) {
    console.error('Error loading member:', error)
    showAlert('error', 'Failed to load family member.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="edit-member-page" v-if="canEdit">
    <!-- LOADING STATE -->
    <LoadingSpinner v-if="loading" message="Loading..." size="large" />

    <!-- MAIN CONTENT -->
    <template v-else-if="familyMember">
      <!-- PAGE HEADER -->
      <PageHeader
        :title="`Edit: ${familyMember.name}`"
        subtitle="Update family member information and photos"
      />

      <!-- ALERT MESSAGES -->
      <AlertMessage
        v-if="alertMessage.visible"
        :type="alertMessage.type"
        :message="alertMessage.message"
      />

      <!-- MEMBER DETAILS SECTION -->
      <section class="member-details">
        <h2>Member Details</h2>

        <!-- EDIT MODE: Show form inputs -->
        <template v-if="editing">
          <form @submit.prevent="saveMember" class="edit-form">
            <FormInput
              id="name"
              :value="editForm.name"
              @update:value="editForm.name = $event"
              label="Full Name"
              type="text"
              required
            />

            <FormInput
              id="birth_year"
              :value="editForm.birthYear"
              @update:value="editForm.birthYear = $event"
              label="Birth Year"
              type="number"
              placeholder="e.g., 1950"
            />

            <FormInput
              id="death_year"
              :value="editForm.deathYear"
              @update:value="editForm.deathYear = $event"
              label="Death Year"
              type="number"
              placeholder="e.g., 2020"
            />

            <FormInput
              id="birth_place"
              :value="editForm.birthPlace"
              @update:value="editForm.birthPlace = $event"
              label="Birth Place"
              type="text"
            />

            <FormInput
              id="occupation"
              :value="editForm.occupation"
              @update:value="editForm.occupation = $event"
              label="Occupation"
              type="text"
            />

            <FormTextarea
              id="short_bio"
              :value="editForm.shortBio"
              @update:value="editForm.shortBio = $event"
              label="Short Biography"
              placeholder="Brief summary of the family member..."
              :rows="4"
            />

            <!-- FORM BUTTONS -->
            <div class="form-buttons">
              <Button type="submit" variant="primary">Save Changes</Button>
              <Button type="button" variant="secondary" @click="cancelEdit">
                Cancel
              </Button>
            </div>
          </form>
        </template>

        <!-- VIEW MODE: Show member info with edit button -->
        <template v-else>
          <div class="member-info">
            <div class="info-group">
              <label>Name:</label>
              <p>{{ familyMember.name }}</p>
            </div>

            <div v-if="familyMember.birthYear" class="info-group">
              <label>Birth Year:</label>
              <p>{{ familyMember.birthYear }}</p>
            </div>

            <div v-if="familyMember.deathYear" class="info-group">
              <label>Death Year:</label>
              <p>{{ familyMember.deathYear }}</p>
            </div>

            <div v-if="familyMember.birthPlace" class="info-group">
              <label>Birth Place:</label>
              <p>{{ familyMember.birthPlace }}</p>
            </div>

            <div v-if="familyMember.occupation" class="info-group">
              <label>Occupation:</label>
              <p>{{ familyMember.occupation }}</p>
            </div>

            <div v-if="familyMember.shortBio" class="info-group">
              <label>Short Biography:</label>
              <p>{{ familyMember.shortBio }}</p>
            </div>
          </div>

          <!-- EDIT BUTTON -->
          <Button variant="primary" @click="startEdit">Edit Member</Button>
        </template>
      </section>

      <section v-if="isAdmin">
        <h2>Biography</h2>
        <p>
          <RouterLink :to="{ path: '/admin/biographies', query: { member: familyMember.id } }">
            Edit the biography and its translations
          </RouterLink>
        </p>
      </section>

      <!-- RELATIONSHIPS SECTION -->
      <section class="relationships-section">
        <h2>Relationships</h2>
        <p v-if="!relationships.length">
          None yet. Relationships are added on the Family management page.
        </p>
        <ul v-else class="relationship-list">
          <li v-for="relative in relationships" :key="relative.relationship_id">
            <span>{{ relative.name }} ({{ relationshipLabel(relative.relationship_type) }})</span>
            <Button variant="danger" size="small" @click="removeRelationship(relative)">
              Remove
            </Button>
          </li>
        </ul>
      </section>

      <!-- IMAGE GALLERY SECTION -->
      <section v-if="images.length" class="gallery-section">
        <h2>Member Photos</h2>
        <ImageGallery
          :images="images"
          :isAdmin="true"
          hasPortrait
          @portrait="choosePortrait"
          @delete="handleImageDelete"
          @edit="editingImage = $event"
        />
        <ImageEditor
          v-if="editingImage"
          :key="editingImage.id"
          :image="editingImage"
          @save="refreshImages"
          @delete="refreshImages"
          @close="editingImage = null"
        />
      </section>

      <!-- IMAGE UPLOAD SECTION -->
      <section class="upload-section">
        <h2>Upload Photos</h2>
        <p class="upload-hint">
          Upload photos of the family member. You can add up to 10 photos total.
        </p>
        <ImageUploader
          :familyMemberId="familyMember.id"
          :currentCount="images.length"
          @upload-success="handleImageUpload"
          @upload-error="(err) => showAlert('error', err)"
        />
      </section>
    </template>

    <!-- ERROR STATE -->
    <div v-else class="error-state">
      <p>Failed to load family member. Please try again.</p>
    </div>
  </div>

  <!-- NO PERMISSION -->
  <div v-else class="access-denied">
    <p>You don't have permission to edit family members.</p>
  </div>
</template>

