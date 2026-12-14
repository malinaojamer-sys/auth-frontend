import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';

interface UserTask {
  id: number;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string | null;
}

interface TaskListResponse {
  success: boolean;
  data: UserTask[];
}

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page">
      <header class="top">
        <div>
          <h1>My Tasks</h1>
          <p>Create and manage tasks for your account.</p>
        </div>
        <a routerLink="/dashboard" class="back">Back to dashboard</a>
      </header>

      @if (message()) {
        <div class="alert">{{ message() }}</div>
      }

      <form class="card" (ngSubmit)="createTask()">
        <h2>Create a task</h2>
        <input
          name="title"
          [(ngModel)]="title"
          placeholder="Task title"
          maxlength="150"
          required
        />
        <textarea
          name="description"
          [(ngModel)]="description"
          placeholder="Description (optional)"
        ></textarea>
        <label>
          Due date
          <input type="date" name="dueDate" [(ngModel)]="dueDate" max="2099-12-31" />
        </label>
        <button type="submit">Create task</button>
      </form>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th>Due</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (t of tasks(); track t.id) {
              <tr>
                <td>
                  <strong>{{ t.title }}</strong>
                  @if (t.description) {
                    <div class="desc">{{ t.description }}</div>
                  }
                </td>
                <td>{{ t.dueDate ?? 'No due date' }}</td>
                <td>
                  <select (change)="updateStatus(t, $any($event.target).value)">
                    <option value="todo" [selected]="t.status === 'todo'">To do</option>
                    <option value="in_progress" [selected]="t.status === 'in_progress'">
                      In progress
                    </option>
                    <option value="done" [selected]="t.status === 'done'">Done</option>
                  </select>
                </td>
                <td>
                  <button type="button" class="danger" (click)="deleteTask(t)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="empty">No tasks yet. Create your first one above.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [
    `
      .page { max-width: 900px; margin: 0 auto; padding: 32px 20px; color: #2d3748; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
      h1 { margin: 0 0 4px; }
      h2 { margin: 0 0 8px; font-size: 18px; }
      p { margin: 0; color: #718096; }
      .back { color: #667eea; text-decoration: none; font-weight: 600; }
      .alert { background: #fed7d7; border-left: 4px solid #e53e3e; color: #c53030; padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
      .card { background: #fff; border-radius: 10px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.08); margin-bottom: 24px; display: flex; flex-direction: column; gap: 12px; }
      .card input, .card textarea { padding: 10px 12px; border: 1px solid #cbd5e0; border-radius: 8px; font: inherit; }
      .card textarea { min-height: 70px; resize: vertical; }
      .card label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; max-width: 240px; }
      button { padding: 10px 16px; border: none; border-radius: 8px; background: #667eea; color: #fff; cursor: pointer; font-weight: 600; align-self: flex-start; }
      button.danger { background: #e53e3e; padding: 8px 14px; }
      .table-wrap { background: #fff; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,.08); overflow-x: auto; }
      table { width: 100%; border-collapse: collapse; }
      th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #edf2f7; font-size: 14px; vertical-align: top; }
      th { background: #f7fafc; color: #4a5568; }
      select { padding: 6px 8px; border: 1px solid #cbd5e0; border-radius: 6px; }
      .desc { color: #718096; font-size: 13px; margin-top: 4px; }
      .empty { text-align: center; color: #718096; padding: 24px; }
    `,
  ],
})
export class MyTasksComponent implements OnInit {
  private http = inject(HttpClient);
  private api = 'http://localhost:3000/api/tasks';

  tasks = signal<UserTask[]>([]);
  message = signal('');

  title = '';
  description = '';
  dueDate = '';

  ngOnInit(): void {
    this.loadTasks();
  }

  loadTasks(): void {
    this.http.get<TaskListResponse>(this.api).subscribe({
      next: (res) => {
        this.tasks.set(res.data ?? []);
        this.message.set('');
      },
      error: (err) => this.message.set(err?.error?.message ?? 'Failed to load tasks'),
    });
  }

  createTask(): void {
    const title = this.title.trim();
    if (!title) {
      this.message.set('Please enter a task title.');
      return;
    }

    this.http
      .post(this.api, {
        title,
        description: this.description.trim() || null,
        dueDate: this.dueDate || null,
      })
      .subscribe({
        next: () => {
          this.title = '';
          this.description = '';
          this.dueDate = '';
          this.message.set('');
          this.loadTasks();
        },
        error: (err) => this.message.set(err?.error?.message ?? 'Failed to create task'),
      });
  }

  updateStatus(task: UserTask, status: string): void {
    this.http.patch(`${this.api}/${task.id}`, { status }).subscribe({
      next: () => this.loadTasks(),
      error: (err) => this.message.set(err?.error?.message ?? 'Failed to update status'),
    });
  }

  deleteTask(task: UserTask): void {
    if (!confirm(`Delete "${task.title}"?`)) return;
    this.http.delete(`${this.api}/${task.id}`).subscribe({
      next: () => this.loadTasks(),
      error: (err) => this.message.set(err?.error?.message ?? 'Failed to delete task'),
    });
  }
}