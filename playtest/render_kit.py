from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib import colors, enums
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph


OUTPUT = Path(__file__).resolve().parents[1] / 'output/pdf/MOLE-Manual-Playtest.pdf'
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
pdf = canvas.Canvas(str(OUTPUT), pagesize=A4)
pdf.setTitle('MOLE Manual Playtest')
pdf.setAuthor('MOLE')
W, H = A4
M = 47
INK = colors.HexColor('#172421')
ACCENT = colors.HexColor('#285A4B')
LIGHT = colors.HexColor('#EFF4F0')
RULE = colors.HexColor('#ADBBB3')
PRINT_PUNCTUATION = str.maketrans({'–': '-', '—': '-', '’': "'", '“': '"', '”': '"'})


def label(text, x, top, size=9, weight='Helvetica-Bold', color=ACCENT):
    pdf.setFillColor(color)
    pdf.setFont(weight, size)
    pdf.drawString(x, H - top - size, text.translate(PRINT_PUNCTUATION))


def paragraph(text, x, top, width=W - 2 * M, size=10.5, leading=15,
              alignment=enums.TA_LEFT):
    style = ParagraphStyle('body', fontName='Helvetica', fontSize=size,
                           textColor=INK, leading=leading, alignment=alignment)
    content = Paragraph(escape(text.translate(PRINT_PUNCTUATION)), style)
    _, height = content.wrap(width, H)
    assert top + height < H - 36, text
    content.drawOn(pdf, x, H - top - height)
    return top + height


def rule(x1, x2, top):
    pdf.setStrokeColor(RULE)
    pdf.setLineWidth(0.55)
    pdf.line(x1, H - top, x2, H - top)


def block(title, body, y):
    label(title, M, y, 11)
    return paragraph(body, M, y + 19) + 14


def header(number, title, intro):
    label('M O L E   /   M A N U A L   P L A Y T E S T', M, 40)
    label(title, M, 59, 32, color=INK)
    end = paragraph(intro, M, 109)
    rule(M, W - M, 148)
    rule(M, W - M, H - 44)
    label(f'{number} / 6', W - M - 26, H - 34, 8)
    assert end < 148, intro
    return 165


def grid(headers, rows, widths, y, row_height=25):
    pdf.setFillColor(LIGHT)
    pdf.rect(M, H - y - row_height, sum(widths), row_height, fill=1, stroke=0)
    for index, row in enumerate([headers, *rows]):
        x = M
        for value, width in zip(row, widths, strict=True):
            bottom = paragraph(value, x + 7, y + 6, width - 14, 9, 12)
            assert bottom <= y + row_height - 2, value
            x += width
        y += row_height
        rule(M, x, y)
    return y


y = header(1, 'Set up the round', '35 minutes of play for 5–8 adults, plus a non-playing Game Master. Allow about an hour for setup, play and private feedback.')
y = block('1   Walk the venue', 'Use a daylight park or campus with venue permission where needed. Mark one walkable boundary, an unmistakable Meeting Point and an Exit. Pick two separate starts. Aim for at least six minutes’ walk from the Runner start to the Exit, with more than one usable route. Mark rough areas for pings on the map. Keep all points away from roads, water, construction and private areas.', y)
y = block('2   Set up WhatsApp', 'Use an announcement thread, a Hunter thread and private chats with the GM. Use aliases. Players share temporary live location privately with the GM if they consent. Hunters get rough areas. A Leak can briefly reveal one Runner’s exact location verbally. Keep the live-location view private. Agree on the GM number and local emergency number.', y)
y = block('3   Deal roles in private', 'Use one Mole card for every group. Deal the roles privately. The Mole appears on the Runner team. Hunters receive each other’s aliases only. Keep the roster on page 4 private.', y)
y = grid(['Players', 'Hunters', 'Mole', 'Runners'], [('5', '1', '1', '3'), ('6', '1', '1', '4'), ('7', '2', '1', '4'), ('8', '2', '1', '5')], [120, 120, 120, 141], y, 22) + 18
y = block('4   Read this out loud', 'Walk only and stop somewhere safe before checking your phone. No touching, blocking paths, unsafe hiding or crossing the marked boundary. Anyone can call SAFETY PAUSE or leave by messaging OUT. The GM can stop the round. If you leave, stop sharing location. When the round ends, everyone stops sharing and the GM clears any location records they kept.', y)
block('5   Agree before starting', 'Confirm everyone is 18+, consents to these rules, knows how to leave and can find the Meeting Point. Hand out the clean map. At the end, collect the private slips before discussing who did what.', y)
pdf.showPage()

y = header(2, 'Run the round', 'Use the GM clock for all timings. Keep private actions and votes in direct messages. The GM’s decisions settle tags and locations.')
y = block('00:00–03:00   Give Runners a head start', 'Start the clock. Runners can move. Hunters hold at their start. Release Hunters at 03:00 and send the first coarse ping. Repeat every 90 seconds during active play. Pause pings during meetings. An innocent ejection changes the interval to 60 seconds for the rest of this round.', y)
y = block('From 03:00   Tag without contact', 'A Hunter reports a close encounter. If the GM can verify roughly 10 m by sight or a marked distance, DM TAG ON. The Hunter replies TAG within 5 seconds and must still be in range. Every attempt starts that Hunter’s 20-second cooldown. No tags within 20 m of the Meeting Point. If you cannot verify range, log it as disputed and let play continue.', y)
y = block('After a tag   Tell the player privately', 'The target becomes a Ghost and cannot act, vote or relay locations. Announce only “a runner was caught”. Ghosts may stop sharing location. Log the tag and check the Shadow win condition.', y)
y = block('From 05:00   Allow one Leak', 'The living Mole can DM LEAK and one real Runner alias once, outside a meeting. Tell Hunters where the target is at that moment, privately by voice, with a 15-second window. The target gets no notification. A caught or ejected Mole loses this action.', y)
y = block('Meeting   Gather, discuss, then vote', 'Each living Runner or Mole can call once. Allow up to two meetings total. Hunters hold and tagging and pings stop. Living Runners DM HERE at the point within 5 minutes. Gather can end early once all arrive. Allow 2 minutes to talk and 60 seconds for one private vote per arrived living player. Eject only with more than half of eligible voters. Otherwise skip. Reveal only whether the ejected player is the Mole. The round clock keeps running.', y)
y = block('Exit, timeout or half caught   End and recap', 'Runners win if all living Runners, including a living Mole, gather within 25 m of the Exit, someone messages ESCAPE and at least two real Runners are alive. Check this after the grace period. Shadow wins when half or more of the starting real Runners are Ghosts (round up) or 35:00 elapses. An OUT player stops counting toward Exit attendance. No Hunters remaining means no contest.', y)
block('Safety pause   Stop the clock', 'Pause immediately on request. Stop play, pings and meeting timers. Resume only when the GM says it is safe. If someone crosses the boundary, remind them to return using a safe route. Log the incident. The first manual round uses a warning for boundary crossings.', y)
pdf.showPage()

header(3, 'Private role cards', 'Cut along the rules. Use the role counts on page 1. Everyone can call SAFETY PAUSE or leave by messaging OUT.')
role_cards = [
    ('HUNTER', 'Shadow team. Wait for RELEASE at 03:00. Follow coarse pings and DM the GM when close. Reply TAG after TAG ON. Freeze during meetings. The Mole’s identity is secret.'),
    ('HUNTER', 'Shadow team. Wait for RELEASE at 03:00. Follow coarse pings and DM the GM when close. Reply TAG after TAG ON. Freeze during meetings. The Mole’s identity is secret.'),
    ('MOLE', 'Shadow team. Act as a Runner. At 05:00 or later, secretly DM LEAK and a Runner’s alias once while alive and outside a meeting. Use only the GM to reach Hunters.'),
    *[('RUNNER', 'Reach the Exit with all living Runners and DM ESCAPE. You can DM MEET once while alive. Arrive to vote. If tagged or ejected, you become a Ghost and stop taking actions.') for _ in range(5)],
]
card_width = (W - 2 * M) / 2
for index, (role, copy) in enumerate(role_cards):
    column = index % 2
    x = M + column * card_width
    top = 170 + (index // 2) * 151
    rule(x, x + card_width, top)
    label(role, x + 11, top + 16, 18, color=INK)
    end = paragraph(copy, x + 11, top + 48, card_width - 24, 10, 14)
    assert end < top + 151
rule(M, W - M, 774)
pdf.setStrokeColor(RULE)
pdf.line(W / 2, H - 170, W / 2, H - 774)
pdf.showPage()

y = header(4, 'GM round sheet', 'Keep this sheet private. Use aliases and elapsed times. Log what players did, what blocked them, and when they had to check their phones.')
y = paragraph('Date / venue __________________________   Round _______   Players _______', M, y) + 12
y = paragraph('Hunters ___________________   Mole _________   Runners ___________________', M, y) + 12
y = paragraph('Meeting Point __________________________   Exit __________________________', M, y) + 18
y = grid(['Time', 'Event', 'Result / observation'], [('', '', '')] * 12, [64, 132, 305], y, 28) + 16
y = paragraph('Track first encounter, tags disputed or confirmed, Leak, meeting call and verdict, early Exit, safety pauses and any stalled stretch. Use the back for additional notes.', M, y) + 13
y = paragraph('Winner ______________   End time _______   Replay yes ____ / ____   Actually replayed ____', M, y) + 12
paragraph('One thing to test differently next round __________________________________________', M, y)
pdf.showPage()

header(5, 'Player feedback', 'Cut into two slips. Use one slip per person. Fill it in privately before the group recap, then hand it to the GM.')
for y in (168, 480):
    label('AFTER THE ROUND', M, y, 11)
    y = paragraph('Round _______    Your role ___________________', M, y + 20) + 13
    y = paragraph('Fun, 1–5 _______    Tension, 1–5 _______    Felt safe throughout?  Yes / No', M, y) + 15
    y = paragraph('Would you play a second round right now?  Yes / No', M, y) + 15
    for prompt in ('What moment made you suspect someone or change your route?',
                   'What felt unfair, unsafe or confusing?',
                   'What one thing would you change?'):
        y = paragraph(prompt, M, y) + 14
        rule(M, W - M, y)
        y += 20
rule(M, W - M, 466)
pdf.showPage()

y = header(6, 'Play the full rulebook', 'Use this variant to test how missions, shrinking sectors and extra powers change the round. Use the rulebook on scoring, boundary penalties and forced gates.')
y = block('Before the round   Prepare nine tasks', 'Walk and mark three overlapping sectors. Use approximate radii of 350, 250 and 150 m, adjusting to safe paths. Put gates 1 and 2 in the overlaps and mark the final gate. Choose a Meeting Point in each sector. Write a unique code on each Scan card and place it where permitted.', y)
y = grid(['Sector / deadline', 'Three example missions. Two are needed.'], [
    ('1 / 12:00', 'Scan a code card at a marked bench. Photo of a blue fixture. Pair at the trail marker for 30 seconds.'),
    ('2 / 24:00', 'Solve a clue to a marked sign and verify there. Photo of a public map. Pair near the map for 30 seconds.'),
    ('3 / 35:00', 'Scan a card at the signboard. Photo of a yellow fixture. Pair at the final path marker for 30 seconds.'),
], [120, 381], y, 39) + 15
y = block('Check gates', 'Two cleared missions plus at least half the living Runner side at each gate for 20 seconds (round up). At the final gate, all living Runner-side players must be there and at least two real Runners alive. Force-open only Gates 1 and 2 at the sector limit. Start the next sector’s own timer when its gate opens. Players have 2 minutes to move into it. Cap the round at 35:00.', y)
y = block('Privately add powers to the cards', 'Give Spy to one Runner at 5 players, plus Medic to a different Runner at 6–8. Spy sees one Hunter for 10 seconds once. Medic can revive one Ghost at 10 m after 20 seconds still, with 15 seconds of immunity. At 05:00 the Mole gains Leak and can also use Fake Clear once for a failed gate attempt and 2-minute penalty, and Block once for a 3-minute lockout. No Mole powers during meetings.', y)
y = block('Run events and scoring', 'At 12:00 freeze pings for 2 minutes. At 18:00 give a 5-minute bonus mission at a safe spot in the current sector. Use the rulebook’s points table. An innocent ejection changes pings to 60 seconds for the next sector. Ghosts may clear solo missions and send one hint, and can be revived.', y)
block('Compare with the core round', 'Use the same replay question. Also record whether players found the missions natural, whether a gate created a close call, and how many minutes play stalled.', y)
pdf.save()
print(OUTPUT)
