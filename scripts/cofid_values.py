#!/usr/bin/env python3
"""Values of the CoFID-based generic foods (src/sources/genericFoods.ts), EU-label style.

Usage: python3 scripts/cofid_values.py McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021.xlsx
The spreadsheet: https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
Needs openpyxl. Prints each key with its EU-style values (docs/EVIDENCIA.md §8).
"""
import json, sys
import openpyxl
M={'chicken_breast_raw':'18-290','chicken_breast_roasted':'18-323','chicken_thigh_raw':'18-289','turkey_breast_raw':'18-349',
'beef_mince_5_raw':'18-508','beef_mince_20_raw':'18-469','pork_tenderloin_raw':'18-510','salmon_raw':'16-356','cod_raw':'16-372',
'shrimp_raw':'16-387','tuna_canned_water':'16-416','egg_raw':'12-937','egg_white_raw':'12-938','rice_white_raw':'11-861',
'rice_white_cooked':'11-862','rice_brown_raw':'11-868','pasta_cooked':'11-1129','oats':'11-788','bread_white':'11-1145',
'bread_wholewheat':'11-981','potato_raw':'13-489','lentils_cooked':'13-661','chickpeas_cooked':'13-662','broccoli_raw':'13-502',
'tomato_raw':'13-517','onion_raw':'13-499','red_pepper_raw':'13-524','spinach_raw':'13-521','lettuce_raw':'13-520','carrot_raw':'13-496',
'zucchini_raw':'13-627','avocado':'14-386','banana':'14-318','apple':'14-319','orange':'14-327','milk_whole':'12-596','milk_semi':'12-313',
'milk_skimmed':'12-307','yogurt_plain':'12-184','cottage_cheese':'12-550','cheese_cured':'12-346','olive_oil':'17-038','butter':'17-685',
'almonds':'14-896','peanut_butter':'14-892','sugar':'17-063','honey':'17-050','red_wine':'17-752','chorizo':'19-516','mango':'14-378'}
wb=openpyxl.load_workbook(sys.argv[1],read_only=True)
rows=list(wb['1.3 Proximates'].iter_rows(values_only=True))
h={k:i for i,k in enumerate(rows[0]) if k}
by={r[0]:r for r in rows[3:] if r[0]}
def num(v):
    if v is None or v in ('N','Tr',''): return None if v in (None,'N','') else 0.0
    try: return float(v)
    except: return None
out={}
for key,code in M.items():
    r=by[code]; g=lambda c: num(r[h[c]])
    P=g('Protein (g)') or 0; F=g('Fat (g)') or 0; C=g('Carbohydrate (g)') or 0; A=g('Alcohol (g)') or 0
    fib=g('AOAC fibre (g)')
    st=g('Starch (g)'); olig=g('Oligosaccharide (g)') or 0
    mono=[g(c) for c in ('Glucose (g)','Galactose (g)','Fructose (g)')]; di=[g(c) for c in ('Sucrose (g)','Maltose (g)','Lactose (g)')]
    ts=g('Total sugars (g)')
    if C==0: cw=0
    elif st is not None and all(x is not None for x in mono+di):
        cw=st/1.10+olig/1.10+sum(mono)+sum(di)/1.05
    elif st is not None and ts is not None:
        cw=st/1.10+olig/1.10+ts/1.05
    else:
        cw=C/1.07; print('approx carbs',key)
    if fib is None: fib=0.0; print('fiber missing ->0',key,r[1])
    kcal=4*P+4*cw+9*F+2*fib+7*A
    out[key]=dict(code=code,name=r[1],kcal=round(kcal),protein=round(P,1),carbs=round(cw,1),fat=round(F,1),fiber=round(fib,1),uk_kcal=num(r[h['Energy (kcal) (kcal)']]),C=C)
for k,v in out.items(): print(k,v)
