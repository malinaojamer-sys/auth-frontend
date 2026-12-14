// src/app/core/services/task.service.ts
// (If you already have a task service, just add the createTask method to it.)
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';

export interface CreateTaskPayload {
  title: string;
  description?: string;
}

const API_URL = 'http://localhost:3000/api';

@Injectable({ providedIn: 'root' })
export class TaskService {
  private http = inject(HttpClient);

  // The auth interceptor adds the Bearer token automatically
  createTask(payload: CreateTaskPayload) {
    return this.http.post(`${API_URL}/tasks`, payload);
  }
}