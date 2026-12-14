import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  isActive: boolean;
  isVerified: boolean;
}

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

interface ListResponse<T> {
  success?: boolean;
  data?: T[];
  users?: T[];
  tasks?: T[];
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page">
      <header class="top">
        <div>
          <h1>Admin Panel</h1>
          <p>Manage registered users, assign roles, and manage tasks.</p>
        </div>
        <div class="links">
          <a routerLink="/dashboard" class="back">Back to dashboard</a>
        </div>
      </header>

      <div class="stats">
        <div class="stat"><strong>{{ total() }}</strong><span>Users</span></div>
        <div class="stat"><strong>{{ verified() }}</strong><span>Verified</span></div>
        <div class="stat"><strong>{{ active() }}</strong><span>Active</span></div>
        <div class="stat"><strong>{{ admins() }}</strong><span>Admins</span></div>
        <div class="stat"><strong>{{ tasks().length }}</strong><span>Tasks</span></div>
      </div>

      @if (message()) {
        <div class="alert">{{ message() }}</div>
      }

      @if (notice()) {
        <div class="notice">{{ notice() }}</div>
      }

      <form class="card" (ngSubmit)="createUser()">
        <h2>Add a user</h2>
        <p class="hint">The account is created already verified, so no email is needed.</p>
        <div class="grid">
          <input name="newName" [(ngModel)]="newName" placeholder="Full name" />
          <input name="newEmail" type="email" [(ngModel)]="newEmail" placeholder="Email" />
          <input
            name="newPassword"
            type="password"
            [(ngModel)]="newPassword"
            placeholder="Temporary password (min 8 characters)"
            autocomplete="new-password"
          />
          <select name="newRole" [(ngModel)]="newRole">
            <option value="user">User</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <button type="submit">Create user</button>
      </form>

      <section class="section">
        <h2>Users</h2>
        <div class="search">
          <input
            type="text"
            placeholder="Search by name or email"
            [(ngModel)]="search"
            (keyup.enter)="loadUsers()"
          />
          <button type="button" (click)="loadUsers()">Search</button>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Verified</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td>{{ u.name }}</td>
                  <td>{{ u.email }}</td>
                  <td>
                    <select (change)="setRole(u, $any($event.target).value)">
                      <option value="user" [selected]="u.role === 'user'">User</option>
                      <option value="admin" [selected]="u.role === 'admin'">Admin</option>
                    </select>
                  </td>
                  <td>{{ u.isVerified ? 'Yes' : 'No' }}</td>
                  <td>
                    <span class="badge" [class.off]="!u.isActive">
                      {{ u.isActive ? 'Active' : 'Deactivated' }}
                    </span>
                  </td>
                  <td class="actions">
                    @if (!u.isVerified) {
                      <button type="button" (click)="verify(u)">Verify</button>
                    }
                    <button type="button" (click)="toggleActive(u)">
                      {{ u.isActive ? 'Deactivate' : 'Activate' }}
                    </button>
                    <button type="button" class="danger" (click)="removeUser(u)">Delete</button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="empty">No users found.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="section">
        <h2>Tasks</h2>
        <form class="card" (ngSubmit)="createTask()">
          <h3>Create a task</h3>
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
                @for (p of activePeople(); track p.id) {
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
                    <select (change)="assignTask(t, $any($event.target).value)">
                      <option value="" [selected]="t.assignedToId === null">Unassigned</option>
                      @for (p of activePeople(); track p.id) {
                        <option [value]="p.id" [selected]="t.assignedToId === p.id">
                          {{ p.name }}
                        </option>
                      }
                    </select>
                  </td>
                  <td>
                    <button type="button" class="danger" (click)="removeTask(t)">Delete</button>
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
      </section>
    </div>
  `,
  styles: [
    `
      .page { max-width: 1000px; margin: 0 auto; padding: 32px 20px; color: #2d3748; }
      .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
      h1 { margin: 0 0 4px; }
      h2 { margin: 0 0 12px; font-size: 20px; }
      h3 { margin: 0 0 8px; font-size: 16px; }
      p { margin: 0; color: #718096; }
      .section { margin-top: 32px; }
      .links { display: flex; gap: 16px; flex-wrap: wrap; }
      .back { color: #667eea; text-decoration: none; font-weight: 600; }
      .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; margin: 24px 0; }
      .stat { background: #fff; border-radius: 10px; padding: 16px; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
      .stat strong { display: block; font-size: 28px; }
      .stat span { color: #718096; font-size: 14px; }
      .alert { background: #fed7d7; border-left: 4px solid #e53e3e; color: #c53030; padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
      .notice { background: #c6f6d5; border-left: 4px solid #38a169; color: #276749; padding: 12px 16px; border-radius: 6px; margin-bottom: 16px; }
      .card { background: #fff; border-radius: 10px; padding: 20px; box-shadow: 0 1px 4px rgba(0,0,0,.08); margin-bottom: 20px; display: flex; flex-direction: column; gap: 12px; }
      .hint { font-size: 13px; }
      .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
      .grid input, .grid select, .card input, .card textarea, .card select { padding: 10px 12px; border: 1px solid #cbd5e0; border-radius: 8px; font: inherit; }
      .card textarea { min-height: 70px; resize: vertical; }
      .card button { align-self: flex-start; }
      .row { display: flex; gap: 16px; flex-wrap: wrap; }
      .row label { display: flex; flex-direction: column; gap: 4px; font-size: 14px; flex: 1; min-width: 200px; }
      .search { display: flex; gap: 8px; margin-bottom: 16px; }
      .search input { flex: 1; padding: 10px 12px; border: 1px solid #cbd5e0; border-radius: 8px; }
      button { padding: 8px 14px; border: none; border-radius: 8px; background: #667eea; color: #fff; cursor: pointer; font-weight: 600; }
      button.danger { background: #e53e3e; }
      .table-wrap { background: #fff; border-radius: 10px; box-shadow: 0 1px 4px rgba(0,0,0,.08); overflow-x: auto; }
      table { width: 100%; border-collapse: collapse; }
      th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid #edf2f7; font-size: 14px; vertical-align: top; }
      th { background: #f7fafc; color: #4a5568; }
      select { padding: 6px 8px; border: 1px solid #cbd5e0; border-radius: 6px; }
      .badge { background: #c6f6d5; color: #276749; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; }
      .badge.off { background: #fed7d7; color: #c53030; }
      .actions { display: flex; gap: 6px; flex-wrap: wrap; }
      .desc { color: #718096; font-size: 13px; margin-top: 4px; }
      .empty { text-align: center; color: #718096; padding: 24px; }
    `,
  ],
})
export class AdminComponent implements OnInit {
  private http = inject(HttpClient);
  private api = 'http://localhost:3000/api';

  users = signal<AdminUser[]>([]);
  tasks = signal<Task[]>([]);
  message = signal('');
  notice = signal('');

  search = '';
  newName = '';
  newEmail = '';
  newPassword = '';
  newRole: 'user' | 'admin' = 'user';

  title = '';
  description = '';
  dueDate = '';
  assigneeId: number | null = null;

  total = computed(() => this.users().length);
  verified = computed(() => this.users().filter((u) => u.isVerified).length);
  active = computed(() => this.users().filter((u) => u.isActive).length);
  admins = computed(() => this.users().filter((u) => u.role === 'admin').length);
  activePeople = computed(() => this.users().filter((u) => u.isActive));

  ngOnInit(): void {
    this.loadUsers();
    this.loadTasks();
  }

  loadUsers(): void {
    const term = this.search.trim();
    const params: Record<string, string> = term ? { search: term } : {};

    this.http.get<ListResponse<AdminUser>>(`${this.api}/admin/users`, { params }).subscribe({
      next: (res) => {
        this.users.set(res.data ?? res.users ?? []);
        this.message.set('');
      },
      error: (err) => this.showError(err),
    });
  }

  loadTasks(): void {
    this.http.get<ListResponse<Task>>(`${this.api}/admin/tasks`).subscribe({
      next: (res) => {
        this.tasks.set(res.data ?? res.tasks ?? []);
      },
      error: (err) => this.showError(err),
    });
  }

  createUser(): void {
    this.notice.set('');
    const email = this.newEmail.trim();

    this.http
      .post(`${this.api}/admin/users`, {
        name: this.newName.trim(),
        email,
        password: this.newPassword,
        role: this.newRole,
      })
      .subscribe({
        next: () => {
          this.notice.set(`${email} was created and is already verified.`);
          this.newName = '';
          this.newEmail = '';
          this.newPassword = '';
          this.newRole = 'user';
          this.message.set('');
          this.loadUsers();
        },
        error: (err) => this.failUsers(err),
      });
  }

  setRole(user: AdminUser, role: string): void {
    this.runUserAction(this.http.patch(`${this.api}/admin/users/${user.id}/role`, { role }));
  }

  toggleActive(user: AdminUser): void {
    this.runUserAction(
      this.http.patch(`${this.api}/admin/users/${user.id}/active`, { isActive: !user.isActive })
    );
  }

  verify(user: AdminUser): void {
    this.runUserAction(this.http.patch(`${this.api}/admin/users/${user.id}/verify`, {}));
  }

  removeUser(user: AdminUser): void {
    if (!confirm(`Delete ${user.email}? This cannot be undone.`)) {
      return;
    }
    this.runUserAction(this.http.delete(`${this.api}/admin/users/${user.id}`));
  }

  createTask(): void {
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
        error: (err) => this.failTasks(err),
      });
  }

  assignTask(task: Task, value: string): void {
    const assignedToId = value === '' ? null : Number(value);
    this.runTaskAction(this.http.patch(`${this.api}/admin/tasks/${task.id}`, { assignedToId }));
  }

  setStatus(task: Task, status: string): void {
    this.runTaskAction(this.http.patch(`${this.api}/admin/tasks/${task.id}`, { status }));
  }

  removeTask(task: Task): void {
    if (!confirm(`Delete the task "${task.title}"?`)) {
      return;
    }
    this.runTaskAction(this.http.delete(`${this.api}/admin/tasks/${task.id}`));
  }

  private runUserAction(request: Observable<unknown>): void {
    request.subscribe({
      next: () => {
        this.message.set('');
        this.loadUsers();
      },
      error: (err) => this.failUsers(err),
    });
  }

  private runTaskAction(request: Observable<unknown>): void {
    request.subscribe({
      next: () => {
        this.message.set('');
        this.loadTasks();
      },
      error: (err) => this.failTasks(err),
    });
  }

  private showError(err: any): void {
    this.message.set(err?.error?.message ?? 'Something went wrong');
  }

  private failUsers(err: any): void {
    this.showError(err);
    this.loadUsers();
  }

  private failTasks(err: any): void {
    this.showError(err);
    this.loadTasks();
  }
}