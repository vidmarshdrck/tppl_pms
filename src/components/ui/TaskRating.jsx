import { Star } from 'lucide-react'
import { RATING_LEVELS, ratingLabel } from '../../lib/departmentTasks.js'

// Star rating for a completed task. Editable only where `onRate` is given
// (the head of the task's department); everyone else sees it read-only.
export default function TaskRating({ rating, onRate, taskTitle }) {
  const stars = rating?.stars ?? 0

  if (!onRate) {
    if (!stars) return <span className="text-xs text-slate-400">Not rated yet</span>
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-slate-600" aria-label={`Rated ${stars} of 5: ${ratingLabel(stars)}`}>
        <StarRow value={stars} />
        <span>{ratingLabel(stars)}</span>
      </span>
    )
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2 text-xs text-slate-600">
      <span className="font-medium text-slate-700">HOD rating</span>
      <div role="radiogroup" aria-label={`Rate how well ${taskTitle} was done`} className="inline-flex">
        {RATING_LEVELS.map((level) => (
          <button
            key={level.stars}
            type="button"
            role="radio"
            aria-checked={stars === level.stars}
            aria-label={`${level.stars} star${level.stars > 1 ? 's' : ''}: ${level.label}`}
            title={`${level.stars} · ${level.label}`}
            onClick={() => onRate(level.stars)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md hover:bg-amber-50"
          >
            <Star size={18} aria-hidden="true" className={level.stars <= stars ? 'fill-amber-400 text-amber-500' : 'text-slate-300'} />
          </button>
        ))}
      </div>
      <span>{stars ? ratingLabel(stars) : 'Not rated yet'}</span>
    </div>
  )
}

function StarRow({ value }) {
  return (
    <span className="inline-flex" aria-hidden="true">
      {RATING_LEVELS.map((level) => (
        <Star key={level.stars} size={14} className={level.stars <= value ? 'fill-amber-400 text-amber-500' : 'text-slate-300'} />
      ))}
    </span>
  )
}
