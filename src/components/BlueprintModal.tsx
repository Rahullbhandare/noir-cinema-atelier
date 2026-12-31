import { Check, Copy, Printer, Share2, X } from 'lucide-react'
import { useState } from 'react'
import { formatInrFull, formatLength } from '../engine/physics'
import type { CinemaConfig, RoomAnalysis } from '../engine/types'
import BlueprintCanvas2D from './BlueprintCanvas2D'
import BrandLogo from './BrandLogo'

interface BlueprintModalProps {
  open: boolean
  config: CinemaConfig
  analysis: RoomAnalysis
  onClose: () => void
  onCopyShareLink: () => Promise<boolean>
}

export default function BlueprintModal({
  open,
  config,
  analysis,
  onClose,
  onCopyShareLink,
}: BlueprintModalProps) {
  const [copied, setCopied] = useState(false)

  if (!open) return null

  const whatsappText = encodeURIComponent(
    `Hi Cinema Atelier team, I designed "${config.projectName}":\n` +
      `• Room: ${formatLength(config.room.lengthM, config.units)} × ${formatLength(config.room.widthM, config.units)} × ${formatLength(config.room.heightM, config.units)}\n` +
      `• Screen: ${config.screen.diagonalIn}" ${config.screen.aspect} (${analysis.footLamberts} fL / ${analysis.hdrNits} nits)\n` +
      `• Audio: Dolby Atmos ${config.audio.layout} (${config.audio.subwoofers} subs) · CEDIA RP22 Level ${analysis.rp22Level}\n` +
      `• Estimated Turnkey Budget: ${formatInrFull(analysis.totalInr)}`,
  )

  return (
    <div className="atelier-modal-scrim" role="dialog" aria-modal="true" aria-label="Cinema Architecture Blueprint">
      <div className="atelier-dossier">
        <header className="atelier-dossier__head no-print">
          <div className="atelier-dossier__brand">
            <BrandLogo compact />
            <div>
              <h2>{config.projectName} · Cinema Blueprint</h2>
              <p>CEDIA/CTA-RP22 Level {analysis.rp22Level} · Turnkey Specification Dossier</p>
            </div>
          </div>
          <div className="atelier-dossier__actions">
            <button
              type="button"
              className="atelier-btn-ghost"
              onClick={async () => {
                const ok = await onCopyShareLink()
                if (ok) {
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2200)
                }
              }}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              <span>{copied ? 'Link copied' : 'Copy share link'}</span>
            </button>
            <button type="button" className="atelier-btn-gold" onClick={() => window.print()}>
              <Printer size={15} />
              <span>Print / Save PDF</span>
            </button>
            <button type="button" className="atelier-icon-btn" onClick={onClose} aria-label="Close blueprint">
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="atelier-dossier__body">
          <section className="atelier-dossier__kpis">
            <div>
              <span>Room envelope</span>
              <strong>
                {formatLength(config.room.lengthM, config.units)} × {formatLength(config.room.widthM, config.units)} ×{' '}
                {formatLength(config.room.heightM, config.units)}
              </strong>
            </div>
            <div>
              <span>CEDIA RP22 Grade</span>
              <strong>
                Level {analysis.rp22Level} ({analysis.rp22Score}/100)
              </strong>
            </div>
            <div>
              <span>Optical Photometry</span>
              <strong>
                {analysis.footLamberts} fL · {analysis.hdrNits} nits
              </strong>
            </div>
            <div>
              <span>Acoustics (RT60)</span>
              <strong>
                {analysis.rt60Sec}s · {analysis.bassUniformityScore}% bass evenness
              </strong>
            </div>
          </section>

          <section className="atelier-dossier__drawings">
            <div className="atelier-dossier__sheet">
              <h3>Floor Plan & Dolby Atmos Layout</h3>
              <BlueprintCanvas2D
                mode="plan"
                config={config}
                analysis={analysis}
                selectedSeatId={analysis.rspSeat.id}
                activeSpeakerId={null}
                showHeatmap={true}
                onSelectSeat={() => undefined}
                compact
              />
            </div>
            <div className="atelier-dossier__sheet">
              <h3>Side Elevation & Sightline Geometry</h3>
              <BlueprintCanvas2D
                mode="section"
                config={config}
                analysis={analysis}
                selectedSeatId={analysis.rspSeat.id}
                activeSpeakerId={null}
                showHeatmap={false}
                onSelectSeat={() => undefined}
                compact
              />
            </div>
          </section>

          <section className="atelier-dossier__table-wrap">
            <h3>Itemized Equipment & Turnkey Build Schedule</h3>
            <table className="atelier-table">
              <thead>
                <tr>
                  <th>System</th>
                  <th>Specification</th>
                  <th className="num">Qty</th>
                  <th className="num">Estimate (INR)</th>
                </tr>
              </thead>
              <tbody>
                {analysis.bom.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <strong>{row.category}</strong>
                      <div className="sub">
                        {row.brand} · {row.model}
                      </div>
                    </td>
                    <td>{row.spec}</td>
                    <td className="num">{row.qty}</td>
                    <td className="num">{formatInrFull(row.totalInr)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Estimated Turnkey Investment (Incl. Design & Acoustic Package)</td>
                  <td className="num">{formatInrFull(analysis.totalInr)}</td>
                </tr>
              </tfoot>
            </table>
          </section>

          <footer className="atelier-dossier__foot no-print">
            <p>Ready for architectural CAD sign-off, acoustic engineering drawings, and pan-India installation?</p>
            <a
              className="atelier-btn-gold"
              href={`https://wa.me/?text=${whatsappText}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Share2 size={15} />
              <span>Send Blueprint via WhatsApp</span>
            </a>
          </footer>
        </div>
      </div>
    </div>
  )
}
