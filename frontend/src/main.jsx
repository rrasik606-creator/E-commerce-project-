import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BrowserRouter } from 'react-router-dom'
import {Provider} from 'react-redux'
import store from './redux/store.js'
import { QueryClient,QueryClientProvider } from '@tanstack/react-query'
import {ReactQueryDevtools} from '@tanstack/react-query-devtools'
import {GoogleOAuthProvider} from "@react-oauth/google";

const queryclient=new QueryClient()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
    <Provider store={store}>
    <QueryClientProvider client={queryclient} >
    <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID}>

    <App />

    </GoogleOAuthProvider>
    <ReactQueryDevtools initialIsOpen={false}/>
    </QueryClientProvider>
    </Provider>
    </BrowserRouter>
  </StrictMode>,
)
