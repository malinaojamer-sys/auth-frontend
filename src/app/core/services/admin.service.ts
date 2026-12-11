import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CreateAdminUserPayload {
  name?: string;
  email: string;
  password: string;
  role?: 'user' | 'admin';
}

export interface AdminUser {
  id: number | string;
  name?: string;
  email: string;
  role?: string;
}

export interface CreateAdminTaskPayload {
  userId: number | string;
  title: string;
  description?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AdminService {
  private http = inject(HttpClient);
  // Update the base URL/port if your backend runs on a different port or environment file
  private apiUrl = 'http://localhost:3000/api/admin';

  getUsers(): Observable<AdminUser[]> {
    return this.http.get<AdminUser[]>(`${this.apiUrl}/users`);
  }

  createUser(payload: CreateAdminUserPayload): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${this.apiUrl}/users`, payload);
  }

  createTask(payload: CreateAdminTaskPayload): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/tasks`, payload);
  }
}