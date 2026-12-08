// The player's own wanted poster on the character page, whenever they have a bounty, and the button that saves it.
import { downloadPoster } from './poster.ts'
import { Card } from './side.tsx'
import './moments.css'

export function PosterCard({ name, bounty, portrait }: { name: string, bounty: number, portrait?: string }) {
  if (bounty <= 0) return null
  return <Card title="懸賞海報" meta={bounty.toLocaleString('en-US') + ' 貝里'}>
    <div className="poster-mini">
      <div className="mo-poster">
        <p className="mo-wanted">WANTED</p>
        <div className="mo-photo">{portrait ? <img src={portrait} alt=""/> : <span>{name.slice(0, 1)}</span>}</div>
        <p className="mo-dead">DEAD OR ALIVE</p>
        <p className="mo-name">{name}</p>
        <p className="mo-amount">{bounty.toLocaleString('en-US')}<small>貝里</small></p>
        <p className="mo-marine">MARINE</p>
      </div>
    </div>
    <button type="button" className="light wide" onClick={() => { void downloadPoster(name, bounty, portrait) }}>下載海報圖片</button>
  </Card>
}
