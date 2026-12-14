import { createContext, use } from 'react'

export const ToastContext = createContext(() => {})

/** show({ text, action: { label, onClick } }) puts a short message at the bottom. */
export const useToast = () => use(ToastContext)
