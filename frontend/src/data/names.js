const plain = (name) => name.trim().replace(/\s+/g, ' ').toLowerCase()

/** "Ann" and " ann" are the same name. */
export const sameName = (a, b) => plain(a) === plain(b)

/** Two profiles that may belong to two people. A profile without a name says nothing. */
export const namesDiffer = (a, b) => Boolean(plain(a) && plain(b)) && !sameName(a, b)
