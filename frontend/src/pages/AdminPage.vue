<script setup>
import { ref, onMounted } from 'vue'
import { useAuthStore } from '@/stores/auth'
import api from '@/services/api'
import PageHeader from '@/components/PageHeader.vue'
import AlertMessage from '@/components/AlertMessage.vue'
import LoadingSpinner from '@/components/LoadingSpinner.vue'
import FormInput from '@/components/FormInput.vue'
import FormSelect from '@/components/FormSelect.vue'
import Button from '@/components/Button.vue'

const authStore = useAuthStore()

// State
const users = ref([])
const loading = ref(false)
const error = ref('')
const success = ref('')

// Form state
const showForm = ref(false)
const newUser = ref({
  email: '',
  name: '',
  password: '',
  role: 'viewer',
})

const roles = [
  { value: 'viewer', label: 'Viewer (Read-only)' },
  { value: 'editor', label: 'Editor (Can edit content)' },
  { value: 'admin', label: 'Admin (Full access)' },
]

/**
 * Load all users
 */
async function loadUsers() {
  loading.value = true
  error.value = ''
  try {
    const response = await api.get('/auth/users')
    users.value = response.data.users || []
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to load users'
  } finally {
    loading.value = false
  }
}

/**
 * Create new user
 */
async function createUser() {
  if (!newUser.value.email || !newUser.value.name || !newUser.value.password) {
    error.value = 'Please fill in all fields'
    return
  }

  error.value = ''
  success.value = ''
  loading.value = true

  try {
    await api.post('/auth/register', {
      email: newUser.value.email,
      name: newUser.value.name,
      password: newUser.value.password,
      role: newUser.value.role,
    })

    success.value = `User "${newUser.value.name}" created successfully`
    newUser.value = { email: '', name: '', password: '', role: 'viewer' }
    showForm.value = false
    await loadUsers()

    // Clear success message after 3 seconds
    setTimeout(() => {
      success.value = ''
    }, 3000)
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to create user'
  } finally {
    loading.value = false
  }
}

/**
 * Deactivate user
 * The account is kept because articles and images refer to it
 */
async function deactivateUser(userId, userName) {
  if (!confirm(`Are you sure you want to deactivate "${userName}"? They will no longer be able to log in.`)) {
    return
  }

  error.value = ''
  try {
    await api.delete(`/auth/users/${userId}`)
    success.value = `User "${userName}" deactivated successfully`
    await loadUsers()

    setTimeout(() => {
      success.value = ''
    }, 3000)
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to deactivate user'
  }
}

/** Person being given a new password, and that password */
const resetUser = ref(null)
const resetPassword = ref('')

/** 12 random characters, without ones that are easily confused */
function randomPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789' // 31: multiples up to 248 fit in a byte
  const bytes = [...crypto.getRandomValues(new Uint8Array(64))].filter((byte) => byte < 248)
  return bytes.slice(0, 12).map((byte) => letters[byte % 31]).join('')
}

function startReset(user) {
  resetUser.value = user
  resetPassword.value = randomPassword()
  error.value = ''
  success.value = ''
}

async function saveReset() {
  const { id, name } = resetUser.value
  error.value = ''
  try {
    await api.put(`/auth/users/${id}/password`, { password: resetPassword.value })
    // Stays until dismissed: this is the last time the password can be seen
    success.value = `New password for "${name}": ${resetPassword.value} (send it to them privately)`
    resetUser.value = null
  } catch (err) {
    const { error: message, details } = err.response?.data || {}
    error.value = details?.[0] || message || 'Failed to change the password'
  }
}

/**
 * Update user role
 */
async function updateUserRole(userId, newRole) {
  error.value = ''
  try {
    await api.put(`/auth/users/${userId}/role`, { role: newRole })
    success.value = 'User role updated successfully'
    await loadUsers()

    setTimeout(() => {
      success.value = ''
    }, 3000)
  } catch (err) {
    error.value = err.response?.data?.error || 'Failed to update user role'
  }
}

// Load users on mount
onMounted(loadUsers)
</script>

<template>
  <div class="admin-page" v-if="authStore.isAdmin">
    <PageHeader
      title="Admin Panel"
      subtitle="Manage users and system settings"
    />

    <!-- Messages -->
    <AlertMessage
      v-if="error"
      type="error"
      :message="error"
      @dismiss="error = ''"
    />
    <AlertMessage
      v-if="success"
      type="success"
      :message="success"
      @dismiss="success = ''"
    />

    <!-- Create User Section -->
    <div class="section">
      <div class="section-header">
        <h2>Create New User</h2>
        <Button
          variant="secondary"
          @click="showForm = !showForm"
        >
          {{ showForm ? 'Hide Form' : 'Show Form' }}
        </Button>
      </div>

      <form v-if="showForm" @submit.prevent="createUser" class="form">
        <FormInput
          id="email"
          label="Email"
          type="email"
          :value="newUser.email"
          placeholder="user@example.com"
          required
          @update:value="newUser.email = $event"
        />

        <FormInput
          id="name"
          label="Full Name"
          type="text"
          :value="newUser.name"
          placeholder="John Doe"
          required
          @update:value="newUser.name = $event"
        />

        <FormInput
          id="password"
          label="Password"
          type="password"
          :value="newUser.password"
          placeholder="••••••••"
          required
          @update:value="newUser.password = $event"
        />

        <FormSelect
          id="role"
          label="Role"
          :value="newUser.role"
          :options="roles"
          required
          @update:value="newUser.role = $event"
        />

        <Button
          type="submit"
          variant="primary"
          :loading="loading"
        >
          {{ loading ? 'Creating...' : 'Create User' }}
        </Button>
      </form>
    </div>

    <!-- Users List Section -->
    <div class="section">
      <h2>All Users ({{ users.length }})</h2>

      <LoadingSpinner
        v-if="loading"
        message="Loading users..."
        size="medium"
      />

      <form v-if="resetUser" class="form" @submit.prevent="saveReset">
        <h3>New password for {{ resetUser.name }}</h3>
        <p>They will be logged out everywhere and need this password to log in again.</p>
        <FormInput
          id="reset-password"
          v-model:value="resetPassword"
          label="New password (at least 8 characters)"
          autocomplete="off"
          required
        />
        <div class="form-actions">
          <Button type="submit" variant="primary">Save password</Button>
          <Button variant="secondary" @click="resetUser = null">Cancel</Button>
        </div>
      </form>

      <div v-if="!loading && users.length > 0" class="users-table">
        <div class="table-header">
          <div class="col-email">Email</div>
          <div class="col-name">Name</div>
          <div class="col-role">Role</div>
          <div class="col-status">Status</div>
          <div class="col-actions">Actions</div>
        </div>

        <div v-for="user in users" :key="user.id" class="table-row">
          <div class="col-email">{{ user.email }}</div>
          <div class="col-name">{{ user.name }}</div>
          <div class="col-role">
            <select
              :value="user.role"
              :disabled="user.id === authStore.user.id"
              @change="updateUserRole(user.id, $event.target.value)"
              class="role-select"
            >
              <option v-for="role in roles" :key="role.value" :value="role.value">
                {{ role.label }}
              </option>
            </select>
          </div>
          <div class="col-status">
            <span :class="['status', user.active ? 'active' : 'inactive']">
              {{ user.active ? 'Active' : 'Inactive' }}
            </span>
          </div>
          <div class="col-actions">
            <Button
              v-if="user.active && user.id !== authStore.user.id"
              variant="secondary"
              size="small"
              @click="startReset(user)"
            >
              Reset password
            </Button>
            <Button
              v-if="user.active && user.id !== authStore.user.id"
              variant="danger"
              size="small"
              :loading="loading"
              @click="deactivateUser(user.id, user.name)"
            >
              Deactivate
            </Button>
          </div>
        </div>
      </div>

      <div v-else-if="!loading" class="empty-state">
        No users found
      </div>
    </div>
  </div>

  <div v-else class="access-denied">
    <h2>Access Denied</h2>
    <p>You don't have permission to access the admin panel.</p>
    <p>Only administrators can manage users and system settings.</p>
  </div>
</template>


