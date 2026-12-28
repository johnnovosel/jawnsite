import { Badges } from './BookCard'
import Cover from './Cover'
import Rating from './Rating'
import styles from './book.module.css'
import type { Book, SortField } from '../types/book'

interface BookTableBodyProps {
  columns: { label: string; accessor: SortField }[]
  tableData: Book[]
  selectedId?: number
  onSelect: (id: number) => void
  showRating: boolean
  showStatus: boolean
}

export default function BookTableBody({
  columns,
  tableData,
  selectedId,
  onSelect,
  showRating,
  showStatus,
}: BookTableBodyProps) {
  return (
    <tbody>
      {tableData.map((data) => {
        const rowClass = `${styles.clickRow} ${data.id === selectedId ? styles.selectedRow : ''}`
        return (
          <tr
            className={rowClass}
            key={data.id}
            data-book={data.id}
            onClick={() => onSelect(data.id)}
          >
            {columns.map(({ accessor }) =>
              accessor === 'title' ? (
                <td key={accessor}>
                  <div className={styles.titleCell}>
                    <span className={styles.thumb}>
                      <Cover book={data} />
                    </span>
                    {/* No onClick: the click bubbles to the row, keyboard included. */}
                    <button type="button" className={styles.rowTitle} aria-pressed={data.id === selectedId}>
                      {data.title}
                    </button>
                  </div>
                </td>
              ) : (
                <td key={accessor}>{data[accessor]}</td>
              ),
            )}
            {showRating && (
              <td className={`${styles.statusCol} ${styles.ratingCol}`}>
                {data.rating ? <Rating value={data.rating} /> : null}
              </td>
            )}
            {showStatus && (
              <td className={styles.statusCol}>
                <Badges book={data} />
              </td>
            )}
          </tr>
        )
      })}
    </tbody>
  )
}
