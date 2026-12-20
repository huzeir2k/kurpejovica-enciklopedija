<script setup>
/**
 * IMAGE GALLERY COMPONENT
 * 
 * Displays a responsive gallery of images with optional captions.
 * Features:
 * - Responsive CSS grid layout
 * - Image zoom/lightbox functionality
 * - Caption display underneath each image
 * - Alt text for accessibility
 * - Clickable images for detail view
 * - Edit button for admin users
 * 
 * Props:
 * - images: Array of image objects
 * - isAdmin: Whether current user is admin
 * - onEdit: Callback when edit button clicked
 * - onDelete: Callback when delete button clicked
 * 
 * Usage:
 * <ImageGallery
 *   :images="images"
 *   :isAdmin="isAdmin"
 *   @edit="handleImageEdit"
 *   @delete="handleImageDelete"
 * />
 */

import { onBeforeUnmount, onMounted, ref } from 'vue'
import Button from '@/components/Button.vue'
import { t } from '@/i18n'
import { imageUrl } from '@/utils/imageUrl'

const props = defineProps({
  /**
   * images: Array of image objects
   * 
   * Each image object should contain:
   * {
   *   id: number,
   *   url: string,
   *   caption: string (optional),
   *   alt_text: string (optional),
   *   display_width: string (CSS width, e.g., "100%" or "300px")
   * }
   */
  images: {
    type: Array,
    default: () => [],
  },

  /**
   * isAdmin: Whether current user has edit permissions
   * Shows edit/delete buttons when true
   */
  isAdmin: {
    type: Boolean,
    default: false,
  },

  /**
   * hasPortrait: Whether the first image is a person's portrait
   * Labels it, and offers the others as a replacement when editing
   */
  hasPortrait: {
    type: Boolean,
    default: false,
  },
})

defineEmits(['edit', 'delete', 'portrait'])

/**
 * selectedImage: Currently selected image for lightbox
 * null when lightbox closed
 */
const selectedImage = ref(null)

/**
 * Close lightbox
 */
function closeImageModal() {
  selectedImage.value = null
}

/**
 * Navigate to next image in lightbox
 */
function nextImage() {
  if (!selectedImage.value) return
  const currentIndex = props.images.findIndex(img => img.id === selectedImage.value.id)
  if (currentIndex < props.images.length - 1) {
    selectedImage.value = props.images[currentIndex + 1]
  }
}

/**
 * Navigate to previous image in lightbox
 */
function prevImage() {
  if (!selectedImage.value) return
  const currentIndex = props.images.findIndex(img => img.id === selectedImage.value.id)
  if (currentIndex > 0) {
    selectedImage.value = props.images[currentIndex - 1]
  }
}

function closeOnEscape(event) {
  if (event.key === 'Escape') closeImageModal()
}
onMounted(() => document.addEventListener('keydown', closeOnEscape))
onBeforeUnmount(() => document.removeEventListener('keydown', closeOnEscape))
</script>

<template>
  <div class="image-gallery">
    <!-- Empty state -->
    <div v-if="images.length === 0" class="gallery-empty">
      <p>{{ t('noPhotos') }}</p>
    </div>

    <!-- Image grid -->
    <div v-else class="gallery-grid">
      <div
        v-for="(image, index) in images"
        :key="image.id"
        class="gallery-item"
      >
        <!-- Image with caption -->
        <button type="button" class="image-wrapper" @click="selectedImage = image">
          <img
            :src="imageUrl(image)"
            :alt="image.alt_text || t('photo')"
            class="gallery-image"
            :style="{ maxWidth: image.display_width || '100%' }"
          />
        </button>

        <!-- Caption underneath image -->
        <div v-if="image.caption" class="image-caption">
          {{ image.caption }}
        </div>

        <!-- Edit/Delete buttons for admin -->
        <div v-if="isAdmin" class="gallery-actions">
          <strong v-if="hasPortrait && index === 0">Portrait</strong>
          <Button
            v-else-if="hasPortrait"
            size="small"
            variant="secondary"
            @click="$emit('portrait', image)"
          >
            Use as portrait
          </Button>
          <Button
            size="small"
            variant="secondary"
            @click="$emit('edit', image)"
          >
            Edit
          </Button>
          <Button
            size="small"
            variant="danger"
            @click="$emit('delete', image)"
          >
            Delete
          </Button>
        </div>
      </div>
    </div>

    <!-- Image lightbox/modal -->
    <div v-if="selectedImage" class="image-modal" @click="closeImageModal">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <button class="modal-close" :aria-label="t('close')" @click="closeImageModal">×</button>
        </div>

        <div class="modal-body">
          <button
            class="modal-nav prev"
            @click="prevImage"
            :disabled="images.indexOf(selectedImage) === 0"
          >
            ← {{ t('previous') }}
          </button>

          <div class="modal-image-container">
            <img
              :src="imageUrl(selectedImage)"
              :alt="selectedImage.alt_text || t('photo')"
              class="modal-image"
            />
          </div>

          <button
            class="modal-nav next"
            @click="nextImage"
            :disabled="images.indexOf(selectedImage) === images.length - 1"
          >
            {{ t('next') }} →
          </button>
        </div>

        <div v-if="selectedImage.caption" class="modal-caption">
          {{ selectedImage.caption }}
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.gallery-empty {
  color: var(--text-muted);
}

.gallery-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  padding: 0.5rem 0;
}

.gallery-item {
  width: 11.5rem;
  padding: 0.3rem;
  border: 1px solid var(--border-light);
  background: var(--bg-subtle);
}

.image-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 10rem;
  padding: 0;
  border: 0;
  background: none;
}

.gallery-image {
  max-height: 100%;
  object-fit: contain;
}

.gallery-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  padding: 0.3rem;
}

/* Lightbox Modal */
.image-modal {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  position: relative;
  background: var(--bg-color);
  border-radius: 2px;
  max-width: 90%;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.modal-header {
  display: flex;
  justify-content: flex-end;
  padding: 1rem;
  border-bottom: 1px solid var(--border-light);
}

.modal-close {
  background: none;
  border: none;
  font-size: 2rem;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-close:hover {
  color: var(--text-color);
}

.modal-body {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2rem;
  padding: 2rem;
  overflow: auto;
}

.modal-image-container {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.modal-image {
  max-width: 100%;
  max-height: 500px;
  object-fit: contain;
}

.modal-nav {
  background: var(--bg-subtle);
  border: 1px solid var(--border-light);
  padding: 0.75rem 1.5rem;
  border-radius: 2px;
  cursor: pointer;
}

.modal-nav:hover:not(:disabled) {
  background: var(--bg-subtle);
}

.modal-nav:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.modal-caption {
  padding: 1rem;
  text-align: center;
  color: var(--text-muted);
  border-top: 1px solid var(--border-light);
  font-size: 0.95rem;
}

/* Responsive */
@media (max-width: 768px) {
  .modal-body {
    gap: 1rem;
    padding: 1rem;
    flex-direction: column;
  }

  .modal-nav {
    width: 100%;
  }

  .modal-image {
    max-height: 300px;
  }
}
</style>
