import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { WorkspaceProvider } from './services/workspace'
import './styles.css'
import './sentinel.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <WorkspaceProvider>
        <App />
      </WorkspaceProvider>
      <Toaster position="bottom-right" toastOptions={{ style: { background: '#ffffff', color: '#16221b', border: '1px solid #e4e9e6' } }} />
    </BrowserRouter>
  </React.StrictMode>,
)
