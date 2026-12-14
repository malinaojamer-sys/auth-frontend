import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { TaskService } from '../../core/services/task.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent {
  private authService = inject(AuthService);
  private taskService = inject(TaskService);

  currentUser = this.authService.currentUser;
  isLoggedIn = this.authService.isLoggedIn;

  newTask = { title: '', description: '' };
  saving = false;
  successMessage = '';
  errorMessage = '';

  createTask(): void {
    if (!this.newTask.title.trim()) {
      this.errorMessage = 'Title is required';
      return;
    }

    this.saving = true;
    this.successMessage = '';
    this.errorMessage = '';

    this.taskService.createTask(this.newTask).subscribe({
      next: () => {
        this.saving = false;
        this.successMessage = 'Task created!';
        this.newTask = { title: '', description: '' };
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err?.error?.message || 'Could not create task';
      },
    });
  }

  logout(): void {
    this.authService.logout();
  }
}