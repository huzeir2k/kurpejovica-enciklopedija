<script setup>
/**
 * BUTTON COMPONENT
 * 
 * Reusable button with multiple variants and states
 * Provides consistent styling and behavior across application
 * 
 * Features:
 * - Multiple variants: primary, secondary, danger, success
 * - Multiple sizes: small, medium, large
 * - Loading state with spinner indicator
 * - Disabled state support
 * - Support for different button types: button, submit, reset
 * - Click event emission for parent handling
 * 
 * Variants:
 * - 'primary' (default): Main action button (blue)
 * - 'secondary': Alternative action button (gray)
 * - 'danger': Destructive action (red) - e.g., delete, cancel
 * - 'success': Positive action (green) - e.g., save, confirm
 * 
 * Sizes:
 * - 'small': Compact button (smaller text, padding)
 * - 'medium' (default): Standard button
 * - 'large': Prominent button (larger text, padding)
 * 
 * Usage:
 * <Button variant="primary" size="large" @click="handleSubmit">
 *   Click me
 * </Button>
 * 
 * @component Button
 * @example
 * // Primary action button
 * <Button @click="handleSave">Save</Button>
 * 
 * @example
 * // Submit button with loading state
 * <Button type="submit" :loading="isLoading">
 *   {{ isLoading ? 'Saving...' : 'Save' }}
 * </Button>
 * 
 * @example
 * // Danger button (delete)
 * <Button variant="danger" size="small" @click="handleDelete">
 *   Delete
 * </Button>
 * 
 * @example
 * // Disabled button
 * <Button :disabled="!formValid">Submit</Button>
 */

/**
 * COMPONENT PROPS
 */
defineProps({
  /**
   * variant: Button style variant
   * 
   * Controls button color and styling via CSS class
   * Possible values: 'primary', 'secondary', 'danger', 'success'
   * validator() ensures only valid values are accepted
   * 
   * - 'primary' (default): Main action button (blue background)
   *   Usage: Save, Submit, Confirm
   * 
   * - 'secondary': Alternative action button (gray background)
   *   Usage: Cancel, Back, Skip
   * 
   * - 'danger': Destructive action button (red background)
   *   Usage: Delete, Logout, Discard
   * 
   * - 'success': Positive action button (green background)
   *   Usage: Approve, Publish, Confirm
   * 
   * @type {String}
   * @default 'primary'
   * @validator Only accepts: 'primary', 'secondary', 'danger', 'success'
   * 
   * @example
   * variant="primary" // Blue button
   * variant="danger" // Red button for delete
   */
  variant: {
    type: String,
    default: 'primary',
    validator: (value) => ['primary', 'secondary', 'danger', 'success'].includes(value),
  },

  /**
   * size: Button size
   * 
   * Controls button padding and text size via CSS class
   * Possible values: 'small', 'medium', 'large'
   * validator() ensures only valid values are accepted
   * 
   * - 'small': Compact button (12px text, tight padding)
   *   Usage: Inline actions, table rows, compact spaces
   * 
   * - 'medium' (default): Standard button (14px text)
   *   Usage: Most buttons, standard forms
   * 
   * - 'large': Prominent button (16px text, generous padding)
   *   Usage: Primary actions, hero section, main CTAs
   * 
   * @type {String}
   * @default 'medium'
   * @validator Only accepts: 'small', 'medium', 'large'
   * 
   * @example
   * size="small" // Compact button
   * size="large" // Prominent button
   */
  size: {
    type: String,
    default: 'medium',
    validator: (value) => ['small', 'medium', 'large'].includes(value),
  },

  /**
   * disabled: Whether button is disabled
   * 
   * true: Button appears disabled and cannot be clicked
   * false: Button is interactive
   * 
   * When disabled:
   * - Button HTML attribute :disabled="true"
   * - CSS styles make button appear grayed out
   * - Click events not fired
   * - Cursor shows "not-allowed"
   * 
   * Note: Also disabled when loading=true
   * Button is automatically disabled if loading prop is true
   * 
   * @type {Boolean}
   * @default false
   * 
   * @example
   * :disabled="!formValid" // Disable if form invalid
   * disabled // Unconditionally disabled
   */
  disabled: {
    type: Boolean,
    default: false,
  },

  /**
   * loading: Whether button is in loading state
   * 
   * true: Shows spinner and disables button
   * false: Normal button appearance
   * 
   * When loading:
   * - Spinner animation shown inside button
   * - Button automatically disabled (clicking prevented)
   * - Useful for async operations (API calls, saving)
   * - Parent typically updates button text: "Saving..." vs "Save"
   * 
   * Button disabled if loading OR disabled prop is true
   * 
   * @type {Boolean}
   * @default false
   * 
   * @example
   * :loading="isSaving" // Show spinner while saving
   * :loading="loading" // Show spinner during async operation
   */
  loading: {
    type: Boolean,
    default: false,
  },

  /**
   * type: HTML button type attribute
   * 
   * Controls button behavior in forms
   * Possible values: 'button', 'submit', 'reset'
   * 
   * - 'button' (default): Regular button, no form action
   *   Usage: Generic actions, not in forms
   * 
   * - 'submit': Submits form when clicked
   *   Usage: Form submit buttons, login forms
   *   Triggers form validation before submission
   * 
   * - 'reset': Resets form to initial values
   *   Usage: Form reset, clear form button
   * 
   * @type {String}
   * @default 'button'
   * 
   * @example
   * type="submit" // Submits form
   * type="reset" // Resets form
   * type="button" // Generic button
   */
  type: {
    type: String,
    default: 'button',
  },
})

/**
 * EMITTED EVENTS
 */
const emit = defineEmits([
  /**
   * click: Emitted when button is clicked
   * 
   * Not emitted if button is disabled or loading
   * Parent component should listen with @click handler
   * 
   * Allows parent to handle button action
   * 
   * @event click
   * 
   * @example
   * <Button @click="handleSubmit">Submit</Button>
   * // handleSubmit() called when button clicked
   */
  'click'
])
</script>

<template>
  <!--
    Classes combine btn + variant + size. Disabled if explicitly disabled OR loading.
    The native event is passed on so parents can use modifiers such as @click.stop.
  -->
  <button
    :class="['btn', `btn-${variant}`, `btn-${size}`]"
    :disabled="disabled || loading"
    :type="type"
    @click="emit('click', $event)"
  >
    <!-- Loading Spinner: Shows only when loading=true -->
    <!-- Spinner animation defined in Button.css -->
    <span v-if="loading" class="spinner"></span>
    <!-- Slot: Content inside button element -->
    <!-- Parent can put text or other elements here -->
    <slot></slot>
  </button>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  padding: 0.35rem 0.9rem;
  border: 1px solid var(--border-color);
  border-radius: 2px;
  background: var(--bg-subtle);
  color: var(--text-color);
  font-weight: 700;
}

.btn:hover:not(:disabled) {
  border-color: var(--text-muted);
  background: var(--bg-color);
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-primary {
  border-color: var(--link-color);
  background: var(--link-color);
  color: var(--button-text);
}

.btn-primary:hover:not(:disabled) {
  border-color: var(--link-color);
  background: var(--link-color);
  filter: brightness(1.12);
}

.btn-danger {
  color: var(--error-color);
}

.btn-small {
  padding: 0.1rem 0.6rem;
  font-size: 0.85rem;
}

.spinner {
  width: 0.9rem;
  height: 0.9rem;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
