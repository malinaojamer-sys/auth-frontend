import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';

interface Task {
  id: number;
  title: string;
  description: string | null;
  status: 'todo' | 'in_progress' | 'done';
  dueDate: string | null;
}

interface ListResponse {
  success: boolean;
  data: Task[];
}

@Component({
  selector: 'app-my-tasks',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="page">
      <header class="top">
        <div>
          <h1>My tasks</h1>
          <p>Tasks assigned to you.</p>
        </div>
        <a routerLink="/dashboard" class="back">Back to dashboard</a>
      </header>

      @if (message()) {
        <div class="alert">{{ message() }}</div>
      }

      <div class="list">
        @for (t of tasks(); track t.id) {
          <div class="card" [class.done]="t.status === 'done'">
            <div class="info">
              <strong>{{ t.title }}</strong>
              @if (t.description) {
                <div class="desc">{{ t.description }}</div>
              }
              <div class="due">{{ t.dueDate ? 'Due ' + t.dueDate : 'No due date' }}</div>
            </div>
            <select (change)="setStatus(t, $any($event.target).value)">
              <option value="todo" [selected]="t.status === 'todo'">To do</option>
              <option value="in_progress" [selected]="t.status === 'in_progress'">
                In progress
              </option>
              <option value="done" [selected]="t.status === 'done'">Done</option>
            </select>
          </div>
        } @empty {
          <div class="empty">Nothing is assigned to you yet.</div>
        }
      </div>
    </div>
  `,
  styles: [
    `
      .page { max-width: 760px; margin: 0 auto; padding: 32px 20px; color: #2d3748; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
      h1 { margin: 0 0 4px; }
      p { margin: 0; color: #718096; }
      .back { color: #667eea; text-decoration: none; font-weight: 600; }
      .alert { background: #fed7d7; border-left: 4px solid #e53e3e; color: #c53030; padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
      .list { display: flex; flex-direction: column; gap: 12px; }
      .card { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; background: #fff; border-radius: 10px; padding: 16px 18px; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
      .card.done .info strong { text-decoration: line-through; color: #a0aec0; }
      .desc { color: #718096; font-size: 14px; margin-top: 4px; }
      .due { color: #a0aec0; font-size: 13px; margin-top: 6px; }
      select { padding: 6px 8px; border: 1px solid #cbd5e0; border-radius: 6px; }
      .empty { text-align: center; color: #718096; padding: 32px; background: #fff; border-radius: 10px; }
    `,
  ],
})
export class MyTasksComponent implements OnInit {
  private http = inject(HttpClient);

  // Must match your backend address (same one the login page uses)
  private api = 'http://localhost:3000/api';

  tasks = signal<Task[]>([]);
  message = signal('');

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.http.get<ListResponse>(`${this.api}/tasks/mine`).subscribe({
      next: (res) => this.tasks.set(res.data),
      error: (err) => this.showError(err),
    });
  }

  setStatus(task: Task, status: string): void {
    this.http.patch(`${this.api}/tasks/${task.id}/status`, { status }).subscribe({
      next: () => {
        this.message.set('');
        this.load();
      },
      error: (err) => this.fail(err),
    });
  }

  // Only shows the message. Used when loading fails, so it can never loop.
  private showError(err: any): void {
    this.message.set(err?.error?.message ?? 'Something went wrong');
  }

  // Used when changing a status fails: show the message, then refresh once.
  private fail(err: any): void {
    this.showError(err);
    this.load();
  }
}