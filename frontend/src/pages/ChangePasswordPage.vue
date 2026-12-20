<script setup>
/**
 * Lets anyone with an account choose a new password
 */
import { reactive, ref } from 'vue'
import { t } from '@/i18n'
import { useAuthStore } from '@/stores/auth'
import PageHeader from '@/components/PageHeader.vue'
import FormInput from '@/components/FormInput.vue'
import Button from '@/components/Button.vue'
import AlertMessage from '@/components/AlertMessage.vue'

const MIN_LENGTH = 8

const authStore = useAuthStore()
const form = reactive({ current: '', next: '', repeat: '' })
const error = ref('')
const saved = ref(false)
const saving = ref(false)

async function save() {
  error.value = ''
  saved.value = false
  if (form.next.length < MIN_LENGTH) {
    error.value = 'passwordTooShort'
    return
  }
  if (form.next !== form.repeat) {
    error.value = 'passwordMismatch'
    return
  }

  saving.value = true
  try {
    await authStore.changePassword(form.current, form.next)
    Object.assign(form, { current: '', next: '', repeat: '' })
    saved.value = true
  } catch (err) {
    error.value = { 403: 'wrongCurrentPassword', 429: 'tooManyLogins' }[err.response?.status] || 'passwordError'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <PageHeader :title="t('changePassword')" />
    <div class="login-box">
      <AlertMessage v-if="error" type="error" :message="t(error)" @dismiss="error = ''" />
      <AlertMessage v-if="saved" type="success" :message="t('passwordChanged')" @dismiss="saved = false" />

      <form @submit.prevent="save">
        <FormInput
          id="current-password"
          v-model:value="form.current"
          :label="t('currentPassword')"
          type="password"
          autocomplete="current-password"
          required
        />
        <FormInput
          id="new-password"
          v-model:value="form.next"
          :label="t('newPassword')"
          type="password"
          autocomplete="new-password"
          required
        />
        <FormInput
          id="repeat-password"
          v-model:value="form.repeat"
          :label="t('repeatPassword')"
          type="password"
          autocomplete="new-password"
          required
        />
        <Button type="submit" variant="primary" size="large" :loading="saving">
          {{ t('changePassword') }}
        </Button>
      </form>
    </div>
  </div>
</template>
