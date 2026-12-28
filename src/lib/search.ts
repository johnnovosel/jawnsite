import type { Book } from '../types/book'

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '')

// Spaces are removed so "jk rowling" finds "J. K. Rowling"; a stray extra hit beats wrongly saying you don't own a book.
export function matches(book: Pick<Book, 'title' | 'author'>, query: string): boolean {
  const text = fold(book.title + book.author)
  return query.split(/\s+/).map(fold).filter(Boolean).every((word) => text.includes(word))
}
