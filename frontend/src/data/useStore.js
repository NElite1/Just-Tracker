import { createContext, use } from 'react'

export const StoreContext = createContext(null)

/** { data, dispatch, today, problem, demo }. `problem` is null, "load" or "save". */
export const useStore = () => use(StoreContext)
