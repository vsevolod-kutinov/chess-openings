"""PGN files -> docs/openings.json + piece SVGs.

The phone never parses PGN: every node already carries its FEN, so the page
needs no chess library. Run: ~/Projects/chesslab/.venv/bin/python build.py
"""

import json
import re
from pathlib import Path

import chess
import chess.pgn
import chess.svg

ROOT = Path(__file__).parent
SITE = ROOT / "docs"  # GitHub Pages serves /docs


def clean(comment: str) -> str:
    # Lichess/Chess.com keep [%clk]/[%eval] commands inside comments
    return re.sub(r"\[%[^\]]*\]", "", comment).strip()


def opening(path: Path) -> dict:
    game = chess.pgn.read_game(path.open(encoding="utf-8"))
    assert game and not game.errors and any(game.mainline_moves()), path
    nodes: list[dict] = []

    def add(node, parent: int | None) -> int:
        i = len(nodes)
        item = {"fen": node.board().board_fen(), "c": clean(node.comment),
                "p": parent, "k": []}
        if parent is not None:
            board = node.parent.board()
            item["san"] = node.san()
            item["n"] = board.fullmove_number
            item["w"] = board.turn == chess.WHITE
            item["m"] = [chess.square_name(node.move.from_square),
                         chess.square_name(node.move.to_square)]
        nodes.append(item)
        item["k"] = [add(child, i) for child in node.variations]
        return i

    add(game, None)
    return {"id": path.stem, "title": game.headers.get("Event", path.stem),
            "side": game.headers.get("Orientation", "white"),
            "section": game.headers.get("Section", "Other"), "nodes": nodes}


def main() -> None:
    data = [opening(p) for p in sorted((ROOT / "pgn").glob("*.pgn"))]
    (SITE / "openings.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for symbol, svg in chess.svg.PIECES.items():
        color = "w" if symbol.isupper() else "b"
        (SITE / "pieces" / f"{color}{symbol.upper()}.svg").write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 45 45">{svg}</svg>')
    print(f"{len(data)} openings, {sum(len(o['nodes']) for o in data)} positions")


if __name__ == "__main__":
    main()
