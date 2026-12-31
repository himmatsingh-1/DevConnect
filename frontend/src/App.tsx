
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom'

import Auth from './components/Auth'
import Dashboard from './pages/Dashboard'
import Messages from './pages/Messages'

// Check whether the user is authenticated
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = sessionStorage.getItem('devconnect_token')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

// Redirect logged-in users away from login/signup
function PublicRoute({ children }: { children: React.ReactNode }) {
  const token = sessionStorage.getItem('devconnect_token')

  if (token) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Default route */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* Public authentication routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Auth />
            </PublicRoute>
          }
        />

        <Route
          path="/signup"
          element={
            <PublicRoute>
              <Auth />
            </PublicRoute>
          }
        />

        {/* Protected dashboard */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Protected messages */}
        <Route
          path="/messages"
          element={
            <ProtectedRoute>
              <Messages />
            </ProtectedRoute>
          }
        />

        {/* Unknown routes */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />

      </Routes>
    </BrowserRouter>
  )
}

export default App
