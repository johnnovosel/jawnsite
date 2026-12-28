import BookTableHead from './BookTableHead'
import BookTableBody from './BookTableBody'
import styles from './book.module.css'
import type { Book, SortField, SortOrder } from '../types/book'

interface BookTableProps {
  books: Book[]
  columns: { label: string; accessor: SortField }[]
  sortField: SortField
  sortOrder: SortOrder
  selectedId?: number
  onSort: (field: SortField) => void
  onSelect: (id: number) => void
}

export default function BookTable({
  books,
  columns,
  sortField,
  sortOrder,
  selectedId,
  onSort,
  onSelect,
}: BookTableProps) {
  const showRating = books.some((b) => b.rating)
  const showStatus = books.some((b) => b.isLoaned || b.isRead)

  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <BookTableHead
          columns={columns}
          sortField={sortField}
          sortOrder={sortOrder}
          onSort={onSort}
          showRating={showRating}
          showStatus={showStatus}
        />
        <BookTableBody columns={columns} tableData={books}
          selectedId={selectedId}
          onSelect={onSelect}
          showRating={showRating}
          showStatus={showStatus}
        />
      </table>
    </div>
  )
}
