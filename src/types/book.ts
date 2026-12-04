export interface Book {
  id: number
  title: string
  author: string
  isLoaned: boolean
  isRead?: boolean
  rating?: number
  description?: string
  coverUrl?: string
}

export type SortField = 'title' | 'author'
export type SortOrder = 'asc' | 'desc'
export type StatusFilter = 'all' | 'owned' | 'loaned'
export type ReadFilter = 'any' | 'read' | 'unread'
