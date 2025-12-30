const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

interface RequestOptions extends RequestInit {
  requireAuth?: boolean;
  timeout?: number;
}

class ApiClient {
  private getAuthToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private async request<T>(
    endpoint: string,
    options: RequestOptions = {},
    retries = 0
  ): Promise<T> {
    const { requireAuth = true, timeout = 30000, ...fetchOptions } = options;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...fetchOptions.headers,
    };

    if (requireAuth) {
      const token = this.getAuthToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        ...fetchOptions,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
        // Prefer details field if available (more specific error), otherwise use error field
        const errorMessage = errorData.details || errorData.error || errorData.message || `HTTP error! status: ${response.status}`;
        const error = new Error(errorMessage);
        // Attach full error data for debugging
        (error as any).errorData = errorData;
        (error as any).statusCode = response.status;
        
        // Retry on 5xx errors or network failures
        if (response.status >= 500 && retries < 3) {
          const delay = Math.pow(2, retries) * 1000; // Exponential backoff: 1s, 2s, 4s
          await new Promise(resolve => setTimeout(resolve, delay));
          return this.request<T>(endpoint, options, retries + 1);
        }
        
        throw error;
      }

      // Handle empty responses
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return response.json();
      }

      return {} as T;
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // Retry on network errors (abort errors, fetch failures)
      if (
        (error.name === 'AbortError' || error.message === 'Failed to fetch' || error.message.includes('network')) &&
        retries < 3
      ) {
        const delay = Math.pow(2, retries) * 1000;
        await new Promise(resolve => setTimeout(resolve, delay));
        return this.request<T>(endpoint, options, retries + 1);
      }
      
      if (error.name === 'AbortError') {
        throw new Error('Request timeout - please try again');
      }
      
      throw error;
    }
  }

  // Auth endpoints
  async signUp(email: string, password: string, name: string) {
    return this.request('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password, name }),
      requireAuth: false,
    });
  }

  async signIn(email: string, password: string) {
    const result = await this.request<{ user: any; token: string }>('/auth/signin', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      requireAuth: false,
    });
    
    if (result.token) {
      localStorage.setItem('auth_token', result.token);
    }
    
    return result;
  }

  async signOut() {
    localStorage.removeItem('auth_token');
    return this.request('/auth/signout', {
      method: 'POST',
    });
  }

  async getCurrentUser() {
    return this.request('/auth/me');
  }

  async syncSupabaseUser(supabaseUserId: string, email: string, name: string) {
    const result = await this.request<{ user: any; token: string }>('/auth/sync-supabase', {
      method: 'POST',
      body: JSON.stringify({ supabase_user_id: supabaseUserId, email, name }),
      requireAuth: false,
    });
    
    if (result.token) {
      localStorage.setItem('auth_token', result.token);
    }
    
    return result;
  }

  // Projects
  async getProjects() {
    return this.request('/projects');
  }

  async getProject(id: string) {
    return this.request(`/projects/${id}`);
  }

  async createProject(data: { name: string; description?: string; color?: string }) {
    return this.request('/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProject(id: string, data: Partial<{ name: string; description: string; color: string; order: number }>) {
    return this.request(`/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProject(id: string) {
    return this.request(`/projects/${id}`, {
      method: 'DELETE',
    });
  }

  // Tasks
  async getTasks() {
    return this.request('/tasks');
  }

  async getTask(id: string) {
    return this.request(`/tasks/${id}`);
  }

  async createTask(data: {
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    assignee_id?: string;
    milestone_id: string;
    project_id: string;
    deadline: string;
    estimated_hours?: number;
    actual_hours?: number;
    start_date?: string;
    is_recurring?: boolean;
    recurrence_pattern?: 'daily' | 'weekly' | 'monthly' | 'yearly';
    recurrence_interval?: number;
    recurrence_end_date?: string;
  }) {
    return this.request('/tasks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTask(id: string, data: any) {
    return this.request(`/tasks/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteTask(id: string) {
    return this.request(`/tasks/${id}`, {
      method: 'DELETE',
    });
  }

  async bulkUpdateTasks(taskIds: string[], updates: {
    status?: string;
    priority?: string;
    assignee_id?: string;
    milestone_id?: string;
  }) {
    return this.request('/tasks/bulk-update', {
      method: 'POST',
      body: JSON.stringify({ task_ids: taskIds, updates }),
    });
  }

  async bulkDeleteTasks(taskIds: string[]) {
    return this.request('/tasks/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ task_ids: taskIds }),
    });
  }

  // Task Dependencies
  async getTaskDependencies(taskId: string) {
    return this.request(`/task-dependencies/task/${taskId}`);
  }

  async getDependentTasks(taskId: string) {
    return this.request(`/task-dependencies/depends-on/${taskId}`);
  }

  async createTaskDependency(data: {
    task_id: string;
    depends_on_task_id: string;
    dependency_type?: 'blocks' | 'precedes' | 'related';
  }) {
    return this.request('/task-dependencies', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteTaskDependency(id: string) {
    return this.request(`/task-dependencies/${id}`, {
      method: 'DELETE',
    });
  }

  // Task Comments
  async getTaskComments(taskId: string) {
    return this.request(`/task-comments/task/${taskId}`);
  }

  async createTaskComment(taskId: string, content: string) {
    return this.request('/task-comments', {
      method: 'POST',
      body: JSON.stringify({ task_id: taskId, content }),
    });
  }

  async updateTaskComment(commentId: string, content: string) {
    return this.request(`/task-comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async deleteTaskComment(commentId: string) {
    return this.request(`/task-comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  // Task Attachments
  async getTaskAttachments(taskId: string) {
    return this.request(`/task-attachments/task/${taskId}`);
  }

  async uploadTaskAttachment(taskId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('task_id', taskId);

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/task-attachments`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async downloadTaskAttachment(attachmentId: string) {
    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/task-attachments/${attachmentId}/download`, {
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = response.headers.get('content-disposition')?.split('filename=')[1] || 'attachment';
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }

  async deleteTaskAttachment(attachmentId: string) {
    return this.request(`/task-attachments/${attachmentId}`, {
      method: 'DELETE',
    });
  }

  // Task Templates
  async getTaskTemplates() {
    return this.request('/task-templates');
  }

  async getTaskTemplate(id: string) {
    return this.request(`/task-templates/${id}`);
  }

  async createTaskTemplate(data: {
    name: string;
    title: string;
    description?: string;
    status?: string;
    priority?: string;
    estimated_hours?: number;
    is_public?: boolean;
  }) {
    return this.request('/task-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateTaskTemplate(id: string, data: {
    name?: string;
    title?: string;
    description?: string;
    status?: string;
    priority?: string;
    estimated_hours?: number;
    is_public?: boolean;
  }) {
    return this.request(`/task-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteTaskTemplate(id: string) {
    return this.request(`/task-templates/${id}`, {
      method: 'DELETE',
    });
  }

  // Milestones
  async getMilestones() {
    return this.request('/milestones');
  }

  async createMilestone(data: {
    title: string;
    description?: string;
    project_id: string;
    deadline: string;
    order?: number;
  }) {
    return this.request('/milestones', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateMilestone(id: string, data: any) {
    return this.request(`/milestones/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteMilestone(id: string) {
    return this.request(`/milestones/${id}`, {
      method: 'DELETE',
    });
  }

  // Meetings
  async getMeetings(includeRelated: boolean = false) {
    const query = includeRelated ? '?includeRelated=true' : '';
    return this.request(`/meetings${query}`);
  }

  async getMeeting(id: string) {
    return this.request(`/meetings/${id}`);
  }

  async createMeeting(data: {
    title: string;
    objective?: string;
    scheduled_at: string;
    expected_duration_minutes?: number;
    project_id?: string;
    jitsi_server_url?: string;
    participant_ids?: string[];
  }) {
    return this.request('/meetings', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateMeeting(id: string, data: any) {
    return this.request(`/meetings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async startMeeting(id: string) {
    return this.request(`/meetings/${id}/start`, {
      method: 'POST',
    });
  }

  async finishMeeting(id: string) {
    return this.request(`/meetings/${id}/finish`, {
      method: 'POST',
    });
  }

  async deleteMeeting(id: string) {
    return this.request(`/meetings/${id}`, {
      method: 'DELETE',
    });
  }

  // Meeting Notes
  async getMeetingNotes(meetingId: string) {
    return this.request(`/meeting-notes/meeting/${meetingId}`);
  }

  async createMeetingNote(meetingId: string, content: string) {
    return this.request('/meeting-notes', {
      method: 'POST',
      body: JSON.stringify({ meeting_id: meetingId, content }),
    });
  }

  async updateMeetingNote(noteId: string, content: string) {
    return this.request(`/meeting-notes/${noteId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  // Meeting Documents
  async getMeetingDocuments(meetingId: string) {
    return this.request(`/uploads/meetings/${meetingId}/documents`);
  }

  async uploadMeetingDocument(meetingId: string, file: File, documentName: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('document_name', documentName);
    formData.append('meeting_id', meetingId);

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/uploads/meetings/${meetingId}/documents`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async deleteMeetingDocument(documentId: string) {
    return this.request(`/uploads/documents/${documentId}`, {
      method: 'DELETE',
    });
  }

  // Notifications
  async getNotifications(params?: { limit?: number; offset?: number; type?: string; read?: boolean }) {
    const queryParams = new URLSearchParams();
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    if (params?.type) queryParams.append('type', params.type);
    if (params?.read !== undefined) queryParams.append('read', params.read.toString());
    
    const queryString = queryParams.toString();
    return this.request(`/notifications${queryString ? `?${queryString}` : ''}`);
  }

  async createNotification(data: {
    type: string;
    title: string;
    message: string;
    user_id: string;
    task_id?: string;
  }) {
    return this.request('/notifications', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async markNotificationRead(notificationId: string) {
    return this.request(`/notifications/${notificationId}/read`, {
      method: 'PUT',
    });
  }

  async markAllNotificationsRead() {
    return this.request('/notifications/read-all', {
      method: 'PUT',
    });
  }

  async deleteNotification(notificationId: string) {
    return this.request(`/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  }

  async deleteAllReadNotifications() {
    return this.request('/notifications/read/all', {
      method: 'DELETE',
    });
  }

  async getUnreadNotificationCount() {
    return this.request('/notifications/unread/count');
  }

  // Activity Logs
  async getActivityLogs() {
    return this.request('/activity-logs');
  }

  async createActivityLog(data: {
    action: string;
    entity_type: string;
    entity_id?: string;
    entity_name?: string;
    details?: any;
  }) {
    return this.request('/activity-logs', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Profiles
  async getProfiles() {
    return this.request('/profiles');
  }

  async getProfile(id: string) {
    return this.request(`/profiles/${id}`);
  }

  async updateProfile(data: { name?: string; avatar?: string }) {
    return this.request('/profiles/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  }

  async uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append('avatar', file);

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/profiles/me/avatar`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  // Meeting Participants
  async getMeetingParticipants(meetingId: string) {
    return this.request(`/meetings/${meetingId}/participants`);
  }

  async addMeetingParticipant(meetingId: string, userId: string, isRequired: boolean = false) {
    return this.request(`/meetings/${meetingId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId, is_required: isRequired }),
    });
  }

  async removeMeetingParticipant(meetingId: string, userId: string) {
    return this.request(`/meetings/${meetingId}/participants/${userId}`, {
      method: 'DELETE',
    });
  }

  // Project Resources
  async getProjectResources(projectId: string, params?: {
    search?: string;
    folder_id?: string | null;
    file_type?: string;
    tags?: string[];
    sort?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.append('search', params.search);
    if (params?.folder_id !== undefined) queryParams.append('folder_id', params.folder_id || 'null');
    if (params?.file_type) queryParams.append('file_type', params.file_type);
    if (params?.tags) params.tags.forEach(tag => queryParams.append('tags', tag));
    if (params?.sort) queryParams.append('sort', params.sort);
    
    const query = queryParams.toString();
    return this.request(`/projects/${projectId}/resources${query ? `?${query}` : ''}`);
  }

  async getProjectResource(resourceId: string) {
    return this.request(`/resources/${resourceId}`);
  }

  async uploadProjectResource(projectId: string, file: File, options?: {
    folder_id?: string;
    description?: string;
    tags?: string[];
  }) {
    const formData = new FormData();
    formData.append('file', file);
    if (options?.folder_id) formData.append('folder_id', options.folder_id);
    if (options?.description) formData.append('description', options.description);
    if (options?.tags) {
      if (Array.isArray(options.tags)) {
        formData.append('tags', JSON.stringify(options.tags));
      } else {
        formData.append('tags', options.tags);
      }
    }

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/projects/${projectId}/resources`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async updateProjectResource(resourceId: string, data: {
    file_name?: string;
    description?: string;
    tags?: string[];
    metadata?: any;
    parent_folder_id?: string | null;
  }) {
    return this.request(`/resources/${resourceId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProjectResource(resourceId: string) {
    return this.request(`/resources/${resourceId}`, {
      method: 'DELETE',
    });
  }

  // Project Resource Folders
  async getProjectResourceFolders(projectId: string, parentFolderId?: string | null) {
    const query = parentFolderId !== undefined ? `?parent_folder_id=${parentFolderId || 'null'}` : '';
    return this.request(`/projects/${projectId}/folders${query}`);
  }

  async createProjectResourceFolder(projectId: string, data: {
    name: string;
    parent_folder_id?: string | null;
  }) {
    return this.request(`/projects/${projectId}/folders`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProjectResourceFolder(folderId: string, data: {
    name?: string;
    parent_folder_id?: string | null;
  }) {
    return this.request(`/folders/${folderId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteProjectResourceFolder(folderId: string) {
    return this.request(`/folders/${folderId}`, {
      method: 'DELETE',
    });
  }

  // Project Resource Versions
  async getProjectResourceVersions(resourceId: string) {
    return this.request(`/resources/${resourceId}/versions`);
  }

  async uploadProjectResourceVersion(resourceId: string, file: File, changeDescription?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (changeDescription) formData.append('change_description', changeDescription);

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/resources/${resourceId}/versions`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async restoreProjectResourceVersion(resourceId: string, versionId: string) {
    return this.request(`/resources/${resourceId}/versions/${versionId}/restore`, {
      method: 'POST',
    });
  }

  // Project Resource Sharing Permissions
  async getProjectResourcePermissions(resourceId: string) {
    return this.request(`/resources/${resourceId}/permissions`);
  }

  async createProjectResourcePermission(resourceId: string, data: {
    user_id: string;
    permission_type: 'view' | 'download' | 'edit' | 'delete';
    expires_at?: string;
  }) {
    return this.request(`/resources/${resourceId}/permissions`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteProjectResourcePermission(resourceId: string, permissionId: string) {
    return this.request(`/resources/${resourceId}/permissions/${permissionId}`, {
      method: 'DELETE',
    });
  }

  // Project Resource Comments
  async getProjectResourceComments(resourceId: string) {
    return this.request(`/resources/${resourceId}/comments`);
  }

  async createProjectResourceComment(resourceId: string, data: {
    content: string;
    parent_comment_id?: string;
  }) {
    return this.request(`/resources/${resourceId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateProjectResourceComment(commentId: string, content: string) {
    return this.request(`/resources/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async deleteProjectResourceComment(commentId: string) {
    return this.request(`/resources/comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  // Project Resource Download Tracking
  async downloadProjectResource(resourceId: string, versionId?: string) {
    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const query = versionId ? `?version_id=${versionId}` : '';
    const response = await fetch(`${API_URL}/resources/${resourceId}/download${query}`, {
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const contentDisposition = response.headers.get('content-disposition');
    const fileName = contentDisposition
      ? contentDisposition.split('filename=')[1]?.replace(/"/g, '') || 'download'
      : 'download';
    
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);

    return { success: true };
  }

  async getProjectResourceDownloadLogs(resourceId: string) {
    return this.request(`/resources/${resourceId}/download-logs`);
  }

  // Chat Messages
  async getChatMessages(params?: {
    channel_id?: string;
    recipient_id?: string;
    thread_id?: string;
    limit?: number;
    offset?: number;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.channel_id) queryParams.append('channel_id', params.channel_id);
    if (params?.recipient_id) queryParams.append('recipient_id', params.recipient_id);
    if (params?.thread_id) queryParams.append('thread_id', params.thread_id);
    if (params?.limit) queryParams.append('limit', params.limit.toString());
    if (params?.offset) queryParams.append('offset', params.offset.toString());
    
    const query = queryParams.toString();
    return this.request(`/chat-messages${query ? `?${query}` : ''}`);
  }

  async createChatMessage(data: {
    content?: string;
    media_url?: string;
    media_type?: string;
    channel_id?: string;
    recipient_id?: string;
    parent_message_id?: string;
    forwarded_from_id?: string;
  }) {
    return this.request('/chat-messages', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async editChatMessage(messageId: string, content: string) {
    return this.request(`/chat-messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async addReaction(messageId: string, emoji: string) {
    return this.request(`/chat-messages/${messageId}/reactions`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  }

  async pinMessage(messageId: string, isPinned: boolean) {
    return this.request(`/chat-messages/${messageId}/pin`, {
      method: 'POST',
      body: JSON.stringify({ is_pinned: isPinned }),
    });
  }

  async searchChatMessages(query: string, channelId?: string, limit?: number) {
    const queryParams = new URLSearchParams();
    queryParams.append('q', query);
    if (channelId) queryParams.append('channel_id', channelId);
    if (limit) queryParams.append('limit', limit.toString());
    return this.request(`/chat-messages/search?${queryParams.toString()}`);
  }

  async getThreadReplies(messageId: string) {
    return this.request(`/chat-messages/${messageId}/replies`);
  }

  async exportChatHistory(channelId?: string, format: 'json' | 'csv' = 'json') {
    const queryParams = new URLSearchParams();
    if (channelId) queryParams.append('channel_id', channelId);
    queryParams.append('format', format);
    return this.request(`/chat-messages/export?${queryParams.toString()}`, {
      requireAuth: true,
    });
  }

  async markChatMessagesRead(messageIds: string[]) {
    return this.request('/chat-messages/mark-read', {
      method: 'PUT',
      body: JSON.stringify({ message_ids: messageIds }),
    });
  }

  async deleteAllChatMessages() {
    return this.request('/chat-messages', {
      method: 'DELETE',
    });
  }

  // Chat Channels
  async getChatChannels() {
    return this.request('/chat-channels');
  }

  async getChatChannel(channelId: string) {
    return this.request(`/chat-channels/${channelId}`);
  }

  async createChatChannel(data: {
    name: string;
    description?: string;
    type?: 'public' | 'private' | 'direct';
  }) {
    return this.request('/chat-channels', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async joinChatChannel(channelId: string) {
    return this.request(`/chat-channels/${channelId}/join`, {
      method: 'POST',
    });
  }

  async leaveChatChannel(channelId: string) {
    return this.request(`/chat-channels/${channelId}/leave`, {
      method: 'POST',
    });
  }

  async getChatChannelMembers(channelId: string) {
    return this.request(`/chat-channels/${channelId}/members`);
  }

  // Chat Presence
  async getChatPresence() {
    return this.request('/chat-presence');
  }

  async getUserPresence(userId: string) {
    return this.request(`/chat-presence/${userId}`);
  }

  async updatePresence(status: 'online' | 'offline' | 'away' | 'busy') {
    return this.request('/chat-presence', {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  // Chat Notifications
  async getChatNotificationPreferences() {
    return this.request('/chat-notifications');
  }

  async updateChatNotificationPreferences(data: {
    enabled?: boolean;
    sound_enabled?: boolean;
    desktop_enabled?: boolean;
    email_enabled?: boolean;
    mention_only?: boolean;
  }) {
    return this.request('/chat-notifications', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // Notes
  async getNotes(params?: {
    filter?: 'all' | 'my' | 'shared' | 'collaborations';
    sort?: 'updated_desc' | 'updated_asc' | 'title_asc' | 'title_desc' | 'created_asc' | 'created_desc' | 'favorite';
    search?: string;
    project_id?: string;
    tag?: string;
    favorite?: boolean;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.filter && params.filter !== 'all') {
      queryParams.append('filter', params.filter);
    }
    if (params?.sort) {
      queryParams.append('sort', params.sort);
    }
    if (params?.search) {
      queryParams.append('search', params.search);
    }
    if (params?.project_id) {
      queryParams.append('project_id', params.project_id);
    }
    if (params?.tag) {
      queryParams.append('tag', params.tag);
    }
    if (params?.favorite) {
      queryParams.append('favorite', 'true');
    }
    const queryString = queryParams.toString();
    return this.request(`/notes${queryString ? `?${queryString}` : ''}`);
  }

  async getNote(id: string) {
    return this.request(`/notes/${id}`);
  }

  async createNote(data: {
    title: string;
    content?: string;
    is_private?: boolean;
    project_id?: string;
    task_id?: string;
    template_id?: string;
    category_id?: string;
    tags?: string[];
  }) {
    return this.request('/notes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateNote(id: string, data: {
    title?: string;
    content?: string;
    is_private?: boolean;
    is_favorite?: boolean;
    project_id?: string;
    task_id?: string;
    category_id?: string;
    tags?: string[];
  }) {
    return this.request(`/notes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteNote(id: string) {
    return this.request(`/notes/${id}`, {
      method: 'DELETE',
    });
  }

  async toggleNoteFavorite(id: string) {
    return this.request(`/notes/${id}/favorite`, {
      method: 'PATCH',
    });
  }

  async addNoteCollaborator(noteId: string, collaboratorId: string, canEdit: boolean = true) {
    return this.request(`/notes/${noteId}/collaborators`, {
      method: 'POST',
      body: JSON.stringify({ collaborator_id: collaboratorId, can_edit: canEdit }),
    });
  }

  async removeNoteCollaborator(noteId: string, collaboratorId: string) {
    return this.request(`/notes/${noteId}/collaborators/${collaboratorId}`, {
      method: 'DELETE',
    });
  }

  async shareNote(noteId: string, userId: string) {
    return this.request(`/notes/${noteId}/share`, {
      method: 'POST',
      body: JSON.stringify({ user_id: userId }),
    });
  }

  async unshareNote(noteId: string, userId: string) {
    return this.request(`/notes/${noteId}/share/${userId}`, {
      method: 'DELETE',
    });
  }

  async getNoteTags() {
    return this.request('/notes/tags/list');
  }

  async getNoteTemplates() {
    return this.request('/notes/templates');
  }

  async createNoteTemplate(data: {
    name: string;
    title: string;
    content?: string;
    is_public?: boolean;
  }) {
    return this.request('/notes/templates', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteNoteTemplate(id: string) {
    return this.request(`/notes/templates/${id}`, {
      method: 'DELETE',
    });
  }

  async exportNote(id: string, format: 'markdown' | 'json' = 'markdown') {
    const response = await fetch(`${API_URL}/notes/${id}/export?format=${format}`, {
      headers: {
        'Authorization': `Bearer ${this.getAuthToken()}`,
      },
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(errorData.error || errorData.message || `HTTP error! status: ${response.status}`);
    }
    if (format === 'markdown') {
      return response.text();
    }
    return response.json();
  }

  async searchUsers(query: string) {
    return this.request(`/notes/users/search?q=${encodeURIComponent(query)}`);
  }

  // Note Versioning
  async getNoteVersions(noteId: string) {
    return this.request(`/notes/${noteId}/versions`);
  }

  async restoreNoteVersion(noteId: string, versionId: string) {
    return this.request(`/notes/${noteId}/versions/${versionId}/restore`, {
      method: 'POST',
    });
  }

  // Note Linking
  async getNoteLinks(noteId: string) {
    return this.request(`/notes/${noteId}/links`);
  }

  async createNoteLink(noteId: string, targetNoteId: string, linkText?: string) {
    return this.request(`/notes/${noteId}/links`, {
      method: 'POST',
      body: JSON.stringify({ target_note_id: targetNoteId, link_text: linkText }),
    });
  }

  async deleteNoteLink(noteId: string, linkId: string) {
    return this.request(`/notes/${noteId}/links/${linkId}`, {
      method: 'DELETE',
    });
  }

  // Note Categories
  async getNoteCategories() {
    return this.request('/notes/categories/list');
  }

  async createNoteCategory(data: {
    name: string;
    parent_category_id?: string;
    color?: string;
    icon?: string;
  }) {
    return this.request('/notes/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateNoteCategory(id: string, data: {
    name?: string;
    parent_category_id?: string;
    color?: string;
    icon?: string;
  }) {
    return this.request(`/notes/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteNoteCategory(id: string) {
    return this.request(`/notes/categories/${id}`, {
      method: 'DELETE',
    });
  }

  // Note Reminders
  async getNoteReminders(noteId: string) {
    return this.request(`/notes/${noteId}/reminders`);
  }

  async createNoteReminder(noteId: string, data: {
    reminder_date: string;
    reminder_message?: string;
  }) {
    return this.request(`/notes/${noteId}/reminders`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateNoteReminder(reminderId: string, data: {
    reminder_date?: string;
    reminder_message?: string;
    is_completed?: boolean;
  }) {
    return this.request(`/notes/reminders/${reminderId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteNoteReminder(reminderId: string) {
    return this.request(`/notes/reminders/${reminderId}`, {
      method: 'DELETE',
    });
  }

  // Note Attachments
  async getNoteAttachments(noteId: string) {
    return this.request(`/notes/${noteId}/attachments`);
  }

  async uploadNoteAttachment(noteId: string, file: File, description?: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('note_id', noteId);
    if (description) {
      formData.append('description', description);
    }

    const token = this.getAuthToken();
    const headers: HeadersInit = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_URL}/uploads/notes/${noteId}/attachments`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    return response.json();
  }

  async deleteNoteAttachment(attachmentId: string) {
    return this.request(`/uploads/note-attachments/${attachmentId}`, {
      method: 'DELETE',
    });
  }

  // Note Comments
  async getNoteComments(noteId: string) {
    return this.request(`/notes/${noteId}/comments`);
  }

  async createNoteComment(noteId: string, data: {
    content: string;
    parent_comment_id?: string;
  }) {
    return this.request(`/notes/${noteId}/comments`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateNoteComment(commentId: string, content: string) {
    return this.request(`/notes/comments/${commentId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });
  }

  async deleteNoteComment(commentId: string) {
    return this.request(`/notes/comments/${commentId}`, {
      method: 'DELETE',
    });
  }

  // Note Duplication
  async duplicateNote(noteId: string, title?: string) {
    return this.request(`/notes/${noteId}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
  }

  // Note Merging
  async mergeNotes(targetNoteId: string, sourceNoteId: string, mergeNotes?: string) {
    return this.request(`/notes/${targetNoteId}/merge`, {
      method: 'POST',
      body: JSON.stringify({ source_note_id: sourceNoteId, merge_notes: mergeNotes }),
    });
  }

  // User Preferences & Settings
  async getUserPreferences() {
    return this.request('/auth/preferences');
  }

  async updateUserPreferences(preferences: {
    email_notifications?: {
      task_assigned?: boolean;
      task_completed?: boolean;
      task_due_soon?: boolean;
      task_overdue?: boolean;
      comment_added?: boolean;
      mention?: boolean;
      project_updated?: boolean;
    };
    theme?: 'light' | 'dark' | 'system';
    language?: string;
    timezone?: string;
    date_format?: string;
    time_format?: '12h' | '24h';
    keyboard_shortcuts?: Record<string, string>;
    workspace_settings?: {
      default_view?: string;
      items_per_page?: number;
      auto_save?: boolean;
    };
    data_retention?: {
      days?: number;
      auto_delete?: boolean;
    };
  }) {
    return this.request('/auth/preferences', {
      method: 'PUT',
      body: JSON.stringify(preferences),
    });
  }

  // API Key Management
  async getApiKeys() {
    return this.request('/auth/api-keys');
  }

  async createApiKey(name: string, permissions?: string[]) {
    return this.request('/auth/api-keys', {
      method: 'POST',
      body: JSON.stringify({ name, permissions }),
    });
  }

  async deleteApiKey(keyId: string) {
    return this.request(`/auth/api-keys/${keyId}`, {
      method: 'DELETE',
    });
  }

  // Data Export
  async exportData(format: 'json' | 'csv' = 'json') {
    const token = this.getAuthToken();
    const headers: HeadersInit = {
      'Authorization': `Bearer ${token}`,
    };

    const response = await fetch(`${API_URL}/auth/export?format=${format}`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP error! status: ${response.status}`);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `taskflow-export-${new Date().toISOString().split('T')[0]}.${format}`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    document.body.removeChild(a);
  }

  // Account Deletion
  async deleteAccount(password: string) {
    return this.request('/auth/delete-account', {
      method: 'DELETE',
      body: JSON.stringify({ password }),
    });
  }
}

export const api = new ApiClient();

