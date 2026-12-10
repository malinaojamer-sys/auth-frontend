import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);

  successMessage = '';

  registerForm = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
    age: [null as number | null, [Validators.min(13), Validators.max(120)]],
  });

  isLoading = this.authService.isLoading;
  error = this.authService.error;

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    const { name, email, password, confirmPassword, age } =
      this.registerForm.value;

    
    if (password !== confirmPassword) {
      this.registerForm.get('confirmPassword')?.setErrors({ mismatch: true });
      return;
    }

    this.authService
      .register({
        name: name ?? '',
        email: email ?? '',
        password: password ?? '',
        age: age ?? undefined,
      })
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;
          this.registerForm.reset();
        },
        error: (err) => {
          console.error('Registration failed:', err);
        },
      });
  }

  get f() {
    return this.registerForm.controls;
  }
}