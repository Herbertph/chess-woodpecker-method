import { Chess } from 'chess.js'

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']
const RANKS = ['1', '2', '3', '4', '5', '6', '7', '8']

// Solid glyphs for both colours; fill and stroke are set by CSS.
const GLYPHS = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const PIECE_NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' }
const PIECE_COLORS = { w: 'white', b: 'black' }

/** Screen-reader name for a square: position, occupant and what the user can do with it. */
export function squareLabel(square, piece, { selected = false, target = null, hint = false } = {}) {
  const parts = [square]
  parts.push(piece ? `${PIECE_COLORS[piece.color]} ${PIECE_NAMES[piece.type]}` : 'empty')
  if (selected) parts.push('selected')
  if (target) parts.push(piece ? 'legal capture' : 'legal move')
  if (hint) parts.push('hint')
  return parts.join(', ')
}

export function resolvedOrientation(sideToMove, orientation) {
  if (orientation === 'white' || orientation === 'black') return orientation
  return sideToMove === 'b' ? 'black' : 'white'
}

/** Squares in reading order for the given orientation, top-left first. */
export function boardSquares(orientation) {
  const ranks = orientation === 'white' ? [...RANKS].reverse() : RANKS
  const files = orientation === 'white' ? FILES : [...FILES].reverse()
  const squares = []
  for (const rank of ranks) {
    for (const file of files) squares.push(file + rank)
  }
  return squares
}

export function pieceMap(fen) {
  const pieces = new Map()
  for (const row of new Chess(fen).board()) {
    for (const piece of row) if (piece) pieces.set(piece.square, piece)
  }
  return pieces
}

function pieceSvg(piece) {
  const color = piece.color === 'w' ? 'white' : 'black'
  return `<svg class="piece piece--${piece.color}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><title>${color} ${PIECE_NAMES[piece.type]}</title><text x="50" y="54" text-anchor="middle" dominant-baseline="central" font-size="84">${GLYPHS[piece.type]}</text></svg>`
}

export function renderBoard(container, view) {
  const {
    fen,
    orientation,
    selected = null,
    targets = [],
    hint = null,
    lastMove = null,
    wrongSquare = null,
    animateSquare = null,
    interactive = true,
    focusSquare = null,
  } = view

  const pieces = pieceMap(fen)
  const targetsBySquare = new Map(targets.map((target) => [target.to, target]))
  const lastFrom = lastMove ? lastMove.slice(0, 2) : null
  const lastTo = lastMove ? lastMove.slice(2, 4) : null
  const bottomRank = orientation === 'white' ? '1' : '8'
  const leftFile = orientation === 'white' ? 'a' : 'h'
  const squares = boardSquares(orientation)
  // Roving tabindex: one square is in the tab order so the board is a single stop.
  const tabSquare = squares.includes(focusSquare) ? focusSquare : squares[0]

  const fragment = document.createDocumentFragment()

  for (const square of squares) {
    const file = square[0]
    const rank = square[1]
    const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 1
    const piece = pieces.get(square) ?? null
    const target = targetsBySquare.get(square)

    const button = document.createElement('button')
    button.type = 'button'
    button.className = `sq sq--${isLight ? 'light' : 'dark'}`
    button.dataset.square = square
    button.dataset.color = isLight ? 'light' : 'dark'
    button.tabIndex = square === tabSquare ? 0 : -1
    button.setAttribute(
      'aria-label',
      squareLabel(square, piece, {
        selected: selected === square,
        target,
        hint: Boolean(hint && (hint.from === square || hint.to === square)),
      }),
    )
    button.setAttribute('aria-pressed', String(selected === square))
    if (piece) button.dataset.piece = `${piece.color}${piece.type.toUpperCase()}`
    if (!interactive) button.setAttribute('aria-disabled', 'true')
    if (selected === square) button.classList.add('is-selected')
    if (target) button.classList.add(piece ? 'is-capture' : 'is-target')
    if (hint && (hint.from === square || hint.to === square)) button.classList.add('is-hint')
    if (lastFrom === square) button.classList.add('is-last-from')
    if (lastTo === square) button.classList.add('is-last-to')
    if (wrongSquare === square) button.classList.add('is-wrong')
    if (animateSquare === square) button.classList.add('is-entering')

    let inner = ''
    if (rank === bottomRank) inner += `<span class="coord coord--file" aria-hidden="true">${file}</span>`
    if (file === leftFile) inner += `<span class="coord coord--rank" aria-hidden="true">${rank}</span>`
    if (piece) inner += pieceSvg(piece)
    if (target) inner += '<span class="mark" aria-hidden="true"></span>'
    button.innerHTML = inner
    fragment.append(button)
  }

  container.dataset.orientation = orientation
  container.dataset.fen = fen
  container.dataset.side = view.sideToMove ?? ''
  container.replaceChildren(fragment)
}
