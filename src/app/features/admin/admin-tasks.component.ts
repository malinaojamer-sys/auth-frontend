import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

interface Task {
  id: number;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string | null;
  assignedToId: number | null;
  assigneeName: string | null;
  assigneeEmail: string | null;
}

interface Person {
  id: number;
  name: string;
  email: string;
  isActive: boolean;
}

interface ListResponse<T> {
  success: boolean;
  data: T[];
}

@Component({
  selector: 'app-admin-tasks',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page">
      <header class="top">
        <div>
          <h1>Tasks</h1>
          <p>Create tasks and assign them to registered people.</p>
        </div>
        <div class="links">
          <a routerLink="/admin" class="back">Users</a>
          <a routerLink="/dashboard" class="back">Dashboard</a>
        </div>
      </header>

      @if (message()) {
        <div class="alert">{{ message() }}</div>
      }

      <form class="card" (ngSubmit)="create()">
        <h2>Create a task</h2>
        <input name="title" [(ngModel)]="title" placeholder="Task title" maxlength="150" />
        <textarea
          name="description"
          [(ngModel)]="description"
          placeholder="Description (optional)"
        ></textarea>
        <div class="row">
          <label>
            Due date
            <input type="date" name="dueDate" [(ngModel)]="dueDate" />
          </label>
          <label>
            Assign to
            <select name="assignee" [(ngModel)]="assigneeId">
              <option [ngValue]="null">Unassigned</option>
              @for (p of people(); track p.id) {
                <option [ngValue]="p.id">{{ p.name }} ({{ p.email }})</option>
              }
            </select>
          </label>
        </div>
        <button type="submit">Create task</button>
      </form>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Task</th>
              <th>Due</th>
              <th>Status</th>
              <th>Assigned to</th>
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
                  <select (change)="setStatus(t, $any($event.target).value)">
                    <option value="todo" [selected]="t.status === 'todo'">To do</option>
                    <option value="in_progress" [selected]="t.status === 'in_progress'">
                      In progress
                    </option>
                    <option value="done" [selected]="t.status === 'done'">Done</option>
                  </select>
                </td>
                <td>
                  <select (change)="assign(t, $any($event.target).value)">
                    <option value="" [selected]="t.assignedToId === null">Unassigned</option>
                    @for (p of people(); track p.id) {
                      <option [value]="p.id" [selected]="t.assignedToId === p.id">
                        {{ p.name }}
                      </option>
                    }
                  </select>
                </td>
                <td>
                  <button type="button" class="danger" (click)="remove(t)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="empty">No tasks yet. Create your first one above.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [
    `
      .page { max-width: 1000px; margin: 0 auto; padding: 32px 20px; color: #2d3748; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
      h1 { margin: 0 0 4px; }
      h2 { margin: 0 0 12px; font-size: 18px; }
      p { margin: 0; color: #718096; }
      .links { display: flex; gap: 16px; flex-wrap: wrap; }
      .back { color: #667eea; text-decoration: none; font-weight: 600; }
      .alert { background: #fed7d7; border-left: 4px solid #e53e3e; color: #c53030; padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
      .card { background: #fff; border-radius: 10px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.08); margin-bottom: 24px; display: flex; flex-direction: column; gap: 12px; }
      .card input, .card textarea, .card select { padding: 10px 12px; border: 1px solid #cbd5e0; border-radius: 8px; font: inherit; }
      .card textarea { min-height: 70px; resize: vertical; }
      .row { display: flex; gap: 16px; flex-wrap: wrap; }
      .row label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; flex: 1; min-width: 200px; }
      button { padding: 10px 16px; border: none; border-radius: 8px; background: #667eea; color: #fff; cursor: pointer; font-weight: 600; align-self: flex-start; }
      button.danger { background: #e53e3e; padding: 8px 14px; }
      .table-wrap { background: #fff; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,.08); overflow-x: auto; }
      table { width: 100%; border-collapse: collapse; }
      th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #edf2f7; font-size: 14px; vertical-align: top; }
      th { background: #f7fafc; color: #4a5568; }
      td select { padding: 6px 8px; border: 1px solid #cbd5e0; border-radius: 6px; max-width: 200px; }
      .desc { color: #718096; font-size: 13px; margin-top: 4px; }
      .empty { text-align: center; color: #718096; padding: 24px; }
    `,
  ],
})
export class AdminTasksComponent implements OnInit {
  private http = inject(HttpClient);

  // Must match your backend address (same one the login page uses)
  private api = 'http://localhost:3000/api';

  tasks = signal<Task[]>([]);
  people = signal<Person[]>([]);
  message = signal('');

  title = '';
  description = '';
  dueDate = '';
  assigneeId: number | null = null;

  ngOnInit(): void {
    this.loadPeople();
    this.loadTasks();
  }

  loadPeople(): void {
    this.http.get<ListResponse<Person>>(`${this.api}/admin/users`).subscribe({
      next: (res) => this.people.set(res.data.filter((p) => p.isActive)),
      error: (err) => this.showError(err),
    });
  }

  loadTasks(): void {
    this.http.get<ListResponse<Task>>(`${this.api}/admin/tasks`).subscribe({
      next: (res) => this.tasks.set(res.data),
      error: (err) => this.showError(err),
    });
  }

  create(): void {
    const title = this.title.trim();
    if (!title) {
      this.message.set('Please enter a task title');
      return;
    }

    this.http
      .post(`${this.api}/admin/tasks`, {
        title,
        description: this.description.trim() || null,
        dueDate: this.dueDate || null,
        assignedToId: this.assigneeId,
      })
      .subscribe({
        next: () => {
          this.title = '';
          this.description = '';
          this.dueDate = '';
          this.assigneeId = null;
          this.message.set('');
          this.loadTasks();
        },
        error: (err) => this.fail(err),
      });
  }

  assign(task: Task, value: string): void {
    const assignedToId = value === '' ? null : Number(value);
    this.run(this.http.patch(`${this.api}/admin/tasks/${task.id}`, { assignedToId }));
  }

  setStatus(task: Task, status: string): void {
    this.run(this.http.patch(`${this.api}/admin/tasks/${task.id}`, { status }));
  }

  remove(task: Task): void {
    if (!confirm(`Delete the task "${task.title}"?`)) {
      return;
    }
    this.run(this.http.delete(`${this.api}/admin/tasks/${task.id}`));
  }

  private run(request: Observable<unknown>): void {
    request.subscribe({
      next: () => {
        this.message.set('');
        this.loadTasks();
      },
      error: (err) => this.fail(err),
    });
  }

  // Only shows the message. Used when loading fails, so it can never loop.
  private showError(err: any): void {
    this.message.set(err?.error?.message ?? 'Something went wrong');
  }

  // Used when an action (create, assign, delete...) fails: show the message,
  // then refresh once so the table matches the database.
  private fail(err: any): void {
    this.showError(err);
    this.loadTasks();
  }
}