import datetime
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation

CATS = {"TIP":"Tips & consejos","RE":"Real estate & modelos","TAS":"Tasación & documentación","CAP":"Captación",
"MKT":"Marketing & promoción","MER":"Mercado, economía & inversiones","NEG":"Negociación","NET":"Networking",
"MUE":"Muestreo","PRO":"Prospección","LID":"Liderazgo","ENT":"Entrevistas","":"Sin categoría"}
AUD = {"V":"Vendedor","C":"Comprador","I":"Inversor","B":"Barrios","X":"Corredores (no sirve)"}
BASE = "https://www.deinmobiliarios.com/blog/"

rows = []
for line in open("rows.txt", encoding="utf-8"):
    line = line.rstrip("\n")
    if not line.strip(): continue
    d, cat, slug, title, aud, prio, angle = (line.split("|") + [""]*7)[:7]
    try:
        dt = datetime.datetime.strptime(d, "%d/%m/%y").date() if d else None
    except ValueError:
        dt = None
    if aud == "X":
        estado, prio_out = "Descartada", "—"
    elif prio == "P":
        estado, prio_out = "Ya publicada", "—"
    else:
        estado, prio_out = "Pendiente", prio
    rows.append([dt, CATS.get(cat, cat), title, BASE + slug, AUD[aud], prio_out, angle, estado, ""])

order = {"A":0,"B":1,"C":2,"—":3}
rows.sort(key=lambda r: (r[7]=="Descartada", order.get(r[5],4), -(r[0].toordinal() if r[0] else 0)))

wb = Workbook()
ws = wb.active
ws.title = "Notas"
headers = ["#","Fecha original","Categoría original","Título original","URL original","Público","Prioridad","Ángulo para Malek","Estado","Nota en malek.com.ar"]
ws.append(headers)
for i, r in enumerate(rows, 1):
    ws.append([i] + r)

hdr_fill = PatternFill("solid", fgColor="0097D9")
for c in ws[1]:
    c.font = Font(bold=True, color="FFFFFF"); c.fill = hdr_fill
    c.alignment = Alignment(vertical="center", wrap_text=True)
widths = [5,12,26,60,40,18,10,48,13,30]
for i, w in enumerate(widths, 1):
    ws.column_dimensions[ws.cell(1, i).column_letter].width = w
for row in ws.iter_rows(min_row=2):
    row[1].number_format = "DD/MM/YYYY"
    row[4].hyperlink = row[4].value; row[4].font = Font(color="0097D9", underline="single")
    for c in (row[3], row[7]): c.alignment = Alignment(wrap_text=True, vertical="top")
    if row[8].value == "Descartada":
        for c in row: c.font = Font(color="9A9A9A") if c.column != 5 else Font(color="9A9A9A", underline="single")
ws.freeze_panes = "A2"
ws.auto_filter.ref = ws.dimensions
dv = DataValidation(type="list", formula1='"Pendiente,En borrador,Publicada,Descartada,Ya publicada"', allow_blank=True)
ws.add_data_validation(dv); dv.add(f"I2:I{ws.max_row}")

# Resumen
s = wb.create_sheet("Resumen")
s.append(["Público", "A", "B", "C", "Total útiles"])
for k, v in AUD.items():
    if k == "X": continue
    sub = [r for r in rows if r[4]==v and r[7]=="Pendiente"]
    s.append([v] + [sum(1 for r in sub if r[5]==p) for p in "ABC"] + [len(sub)])
s.append([])
s.append(["Descartadas (para corredores / datos viejos / alquileres)", sum(1 for r in rows if r[7]=="Descartada")])
s.append(["Ya publicadas en malek.com.ar", sum(1 for r in rows if r[7]=="Ya publicada")])
s.append(["Total relevadas", len(rows)])
s.append([])
s.append(["Prioridad A = encaja directo con tu negocio (vender casas en CABA) o tiene un ángulo muy tuyo."])
s.append(["Prioridad B = útil para clientes, menos urgente. C = de nicho, duplicada o con datos que hay que actualizar."])
for c in s[1]: c.font = Font(bold=True, color="FFFFFF"); c.fill = hdr_fill
s.column_dimensions["A"].width = 60
wb.save("notas-deinmobiliarios.xlsx")
print(len(rows), "filas")
for r in s.iter_rows(values_only=True): print(r)
