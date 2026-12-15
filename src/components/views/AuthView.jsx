import React from 'react';
import { Users, School, Mail, Lock } from 'lucide-react';

export function AuthView({
  isLogin,
  isSignup,
  handleAuthSubmit,
  authError,
  nameInput,
  setNameInput,
  institutionInput,
  setInstitutionInput,
  emailInput,
  setEmailInput,
  passwordInput,
  setPasswordInput,
  authSubmitting,
  navigate,
}) {
  return (
    <section className="auth-section">
      <div className="auth-card">
        <div className="auth-card-header">
          <h2>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
          <p>
            {isLogin
              ? 'Access your secure academic vault workspace'
              : 'Register your institution with EduVault'}
          </p>
        </div>

        <form onSubmit={handleAuthSubmit} className="auth-form">
          {authError ? (
            <p className="auth-error" role="alert">{authError}</p>
          ) : null}
          {isSignup && (
            <>
              <div className="form-group">
                <label htmlFor="fullname">Full Name</label>
                <div className="input-wrapper">
                  <Users size={16} />
                  <input
                    type="text"
                    id="fullname"
                    placeholder="John Doe"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label htmlFor="auth-institution">Institution</label>
                <div className="input-wrapper">
                  <School size={16} />
                  <select
                    id="auth-institution"
                    value={institutionInput}
                    onChange={(e) => setInstitutionInput(e.target.value)}
                  >
                    <option value="inst-1">St. Xavier High School</option>
                    <option value="inst-2">Cambridge Global Academy</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <div className="input-wrapper">
              <Mail size={16} />
              <input
                type="email"
                id="email"
                placeholder="you@school.edu"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <div className="input-wrapper">
              <Lock size={16} />
              <input
                type="password"
                id="password"
                placeholder="••••••••"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={authSubmitting}>
            {authSubmitting
              ? (isLogin ? 'Logging in…' : 'Creating account…')
              : (isLogin ? 'Log In' : 'Sign Up')}
          </button>
        </form>

        <div className="auth-card-footer">
          {isLogin ? (
            <p>
              New to EduVault?{' '}
              <span onClick={() => { setEmailInput(''); navigate('/signup'); }}>Create an account</span>
            </p>
          ) : (
            <p>
              Already have an account?{' '}
              <span onClick={() => { setEmailInput('arabisvi@gmail.com'); navigate('/login'); }}>Log in instead</span>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
