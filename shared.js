export const categories = ['Camera', 'Audio', 'Lighting', 'Computer', 'Accessories']
export const day = (offset = 0) =>
  new Date(Date.now() + offset * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Kolkata' })

export function status(item, today) {
  if (!item.loan) return 'Available'
  return item.loan.due < today ? 'Overdue' : 'On loan'
}

export const format = (date) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  })
