import pyodbc
import pandas as pd
import numpy as np
import json
import os
import re
import datetime
import time
import pickle

from google_sheets import get_db_connection_string, load_config
from etl_processor import (
    clean_programa,
    CODIGOS_EXCLUIDOS_SERVICIO,
    apply_fn_limpieza,
    clean_ips,
    resolve_ips_name,
    PHC_POLICY_CUTOVER_DATE,
    HISTORICAL_MAX_DATE,
    get_text_cleaning_rules,
    MESES_ES,
    clean_estado_phc,
    enrich_and_filter_phc,
    is_programa_especialistas,
    clean_cencos_medico,
    is_especialista_retirado,
    CODIGOS_EXCLUIDOS_SERVICIO
)

def connect_db(db_key, timeout=20, retries=3, delay=5):
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            return pyodbc.connect(get_db_connection_string(db_key), timeout=timeout)
        except Exception as e:
            last_err = e
            if attempt < retries:
                print(f"   [Reintento {attempt}/{retries}] Conexión a {db_key} falló ({e}). Esperando {delay}s...")
                time.sleep(delay)
            else:
                print(f"   [ERROR CRÍTICO] No se pudo conectar a {db_key} tras {retries} intentos: {e}")
    if last_err is not None:
        raise last_err
    raise RuntimeError(f"No se pudo conectar a {db_key} tras {retries} intentos.")

print("=== EJECUTANDO ETL REAL CON LAS REGLAS EXACTAS DE POWERQUERY ===")
start_time = time.time()

# 1. CARGA DE REPOSITORIO HISTÓRICO (tbl_citas_atendidas congelado hasta 31/08/2026)
# Por política de negocio: tbl_citas_atendidas es solo repositorio histórico cerrado hasta 31/08/2026.
# No se generan nuevos cálculos ni descargas pesadas sobre esta tabla; se reutiliza el caché histórico congelado.
print(f"1/5 Cargando repositorio histórico (tbl_citas_atendidas hasta {HISTORICAL_MAX_DATE})...")
df_agenda = pd.DataFrame()
if os.path.exists("sql_cache.pkl"):
    try:
        with open("sql_cache.pkl", "rb") as f_c:
            cached_pack = pickle.load(f_c)
            if isinstance(cached_pack, dict) and "pendientes" in cached_pack:
                p_df = cached_pack["pendientes"]
                if isinstance(p_df, pd.DataFrame) and not p_df.empty:
                    f_series = pd.to_datetime(p_df["FECHA DE ATENCION"]).dt.strftime("%Y-%m-%d")
                    df_agenda = p_df[f_series <= HISTORICAL_MAX_DATE].copy()
                    if not df_agenda.empty:
                        if 'SERVICIO' in df_agenda.columns:
                            df_agenda = df_agenda[~df_agenda['SERVICIO'].astype(str).str.strip().isin(CODIGOS_EXCLUIDOS_SERVICIO)].copy()
                        if 'PROGRAMA' in df_agenda.columns:
                            df_agenda = df_agenda[~df_agenda['PROGRAMA'].astype(str).str.strip().str.startswith((
                                "Procedimientos Menores", "Procedimientos Dermatologia", "Programa de Anticoagulación",
                                "Control Grupal CYD", "Ingreso Programa Dislipidemia", "Control Programa Dislipidemia"
                            ))].copy()
                        mask_ret_h = df_agenda.apply(lambda r: is_especialista_retirado(r.get('cargo'), r.get('PROGRAMA'), r.get('SERVICIO'), r.get('NOMBRE IPS')), axis=1)
                        df_agenda = df_agenda[~mask_ret_h].copy()
                        print(f"   --> Repositorio histórico congelado cargado de caché: {len(df_agenda):,} filas (hasta {HISTORICAL_MAX_DATE}).")
                elif isinstance(p_df, list) and len(p_df) > 0:
                    pends = [p for p in p_df if str(p.get("FECHA DE ATENCION", ""))[:10] <= HISTORICAL_MAX_DATE]
                    if pends:
                        df_agenda = pd.DataFrame(pends)
                        if 'SERVICIO' in df_agenda.columns:
                            df_agenda = df_agenda[~df_agenda['SERVICIO'].astype(str).str.strip().isin(CODIGOS_EXCLUIDOS_SERVICIO)].copy()
                        if 'PROGRAMA' in df_agenda.columns:
                            df_agenda = df_agenda[~df_agenda['PROGRAMA'].astype(str).str.strip().str.startswith((
                                "Procedimientos Menores", "Procedimientos Dermatologia", "Programa de Anticoagulación",
                                "Control Grupal CYD", "Ingreso Programa Dislipidemia", "Control Programa Dislipidemia"
                            ))].copy()
                        mask_ret_h = df_agenda.apply(lambda r: is_especialista_retirado(r.get('cargo'), r.get('PROGRAMA'), r.get('SERVICIO'), r.get('NOMBRE IPS')), axis=1)
                        df_agenda = df_agenda[~mask_ret_h].copy()
                        print(f"   --> Repositorio histórico congelado cargado de caché: {len(df_agenda):,} filas (hasta {HISTORICAL_MAX_DATE}).")
    except Exception as e_c:
        print(f"   [Aviso] Error leyendo histórico de caché: {e_c}")

sql_excluded_codes = ', '.join(f"'{c}'" for c in sorted(CODIGOS_EXCLUIDOS_SERVICIO))

if df_agenda.empty:
    print("   --> Extrayendo histórico desde SQL Server (tbl_citas_atendidas)...")
    conn_agenda = connect_db("db_agendaweb")
    query_agenda = f"""
    WITH BaseData AS (
        SELECT 
            CAST(fechaatencion AS date) AS [FECHA DE ATENCION],
            TRY_CONVERT(time(0), horaatencion) AS [HORA DE ATENCION],
            nombreips AS [NOMBRE IPS],
            nombreips AS IPS_RAW,
            profesional AS [NOMBRE PROFESIONAL],
            tipoidentificacion AS ID,
            identificacion AS DOCUMENTO,
            nompaciente AS [NOMBRE PACIENTE],
            asistida AS ASISTIDA,
            atendidoipsa AS [ATENDIDA EN IPSA],
            CASE WHEN UPPER(LTRIM(RTRIM(asistida))) COLLATE Latin1_General_CI_AI = 'SI' THEN 1 ELSE 0 END AS BINARIO_ASISTIDA,
            CASE WHEN UPPER(LTRIM(RTRIM(atendidoipsa))) COLLATE Latin1_General_CI_AI = 'SI' THEN 1 ELSE 0 END AS BINARIO_ATENDIDA,
            identitycitas AS ID_CITA,
            codigoservicio AS SERVICIO,
            horaatencion AS HORAATENCION_RAW,
            fechaatencion AS FECHA_ATENCION_RAW,
            CASE WHEN EXISTS (
                SELECT 1 FROM dbo.tbl_citas_phc p WITH (NOLOCK)
                WHERE p.[Estado PHC] = 'En progreso'
                  AND LTRIM(RTRIM(p.[Identificación Paciente])) = identificacion
                  AND CAST(p.Hora AS date) = CAST(fechaatencion AS date)
                  AND LTRIM(RTRIM(p.[Código SURACUP])) NOT IN ({sql_excluded_codes})
            ) THEN 1 ELSE 0 END AS ES_PHC_EN_PROGRESO
        FROM dbo.tbl_citas_atendidas WITH (NOLOCK)
        WHERE fechaatencion >= DATEFROMPARTS(YEAR(GETDATE()) - 1, 1, 1)
          AND fechaatencion < DATEADD(day, 1, CAST('{HISTORICAL_MAX_DATE}' AS date))
          AND codigoservicio IS NOT NULL
          AND codigoservicio NOT IN ({sql_excluded_codes})
          AND horaatencion IS NOT NULL
    ),
    CalculoDiferencia AS (
        SELECT *,
            LAG([HORA DE ATENCION]) OVER (
                PARTITION BY DOCUMENTO, [FECHA DE ATENCION], SERVICIO 
                ORDER BY [HORA DE ATENCION], ID_CITA
            ) AS HoraAnterior
        FROM BaseData
    ),
    AgrupacionCitas AS (
        SELECT *,
            SUM(CASE 
                WHEN HoraAnterior IS NULL THEN 1 
                WHEN DATEDIFF(MINUTE, HoraAnterior, [HORA DE ATENCION]) > 300 THEN 1 
                ELSE 0 
            END) OVER (
                PARTITION BY DOCUMENTO, [FECHA DE ATENCION], SERVICIO 
                ORDER BY [HORA DE ATENCION], ID_CITA 
                ROWS UNBOUNDED PRECEDING
            ) AS GrupoCita
        FROM CalculoDiferencia
    ),
    CitasClasificadas AS (
        SELECT *,
            ROW_NUMBER() OVER (
                PARTITION BY DOCUMENTO, [FECHA DE ATENCION], SERVICIO, GrupoCita
                ORDER BY 
                    ES_PHC_EN_PROGRESO DESC,
                    BINARIO_ATENDIDA DESC,
                    ID_CITA DESC
            ) AS OrdenDuplicado
        FROM AgrupacionCitas
    )
    SELECT 
        [FECHA DE ATENCION],
        [HORA DE ATENCION],
        [NOMBRE IPS],
        [NOMBRE PROFESIONAL],
        ID,
        DOCUMENTO,
        [NOMBRE PACIENTE],
        ASISTIDA,
        [ATENDIDA EN IPSA],
        BINARIO_ASISTIDA,
        BINARIO_ATENDIDA,
        ID_CITA,
        SERVICIO,
        HORAATENCION_RAW,
        FECHA_ATENCION_RAW,
        CASE WHEN (BINARIO_ASISTIDA = 1 AND BINARIO_ATENDIDA = 0) OR ES_PHC_EN_PROGRESO = 1 THEN 1 ELSE 0 END AS BINARIO_PENDIENTE,
        CASE WHEN BINARIO_ASISTIDA = 0 AND ES_PHC_EN_PROGRESO = 0 THEN 1 ELSE 0 END AS BINARIO_INASISTIDA,
        1 AS Cant
    FROM CitasClasificadas c
    WHERE OrdenDuplicado = 1
      AND (
          (BINARIO_ASISTIDA = 1 AND BINARIO_ATENDIDA = 0)
          OR ES_PHC_EN_PROGRESO = 1
      )
    """
    df_agenda = pd.read_sql(query_agenda, conn_agenda)
    conn_agenda.close()

# Extracción de fecha máxima y conexión a TBL_CITAS_PHC
print("   --> Conectando a TBL_CITAS_PHC...")
conn_phc = connect_db("db_agendaweb", timeout=20)

max_phc_date_str = ""
try:
    c_m = conn_phc.cursor()
    c_m.execute("SELECT MAX(Hora) FROM dbo.tbl_citas_phc WITH (NOLOCK)")
    row_m = c_m.fetchone()
    if row_m and row_m[0]:
        max_phc_date_str = str(row_m[0])[:10]
        print(f"   --> Fecha máxima registrada en tbl_citas_phc: {max_phc_date_str}")
except Exception as e_max:
    print(f"   [Warning] Error calculando fecha máxima de PHC: {e_max}")

# Extracción a partir de la fecha de corte (23/10/2026): tbl_citas_phc como fuente principal con Orden como ID_CITA
query_phc_post = f"""
SELECT 
    CAST(p.Hora AS date) AS [FECHA DE ATENCION],
    TRY_CONVERT(time(0), p.Hora) AS [HORA DE ATENCION],
    p.IPS AS [IPS_RAW],
    p.Orden AS ID_CITA,
    p.[Tipo Identificación Paciente] AS ID,
    LTRIM(RTRIM(p.[Identificación Paciente])) AS DOCUMENTO,
    LTRIM(RTRIM(
        ISNULL(p.[Primer Nombre Paciente],'') + ' ' + 
        ISNULL(p.[Segundo Nombre Paciente],'') + ' ' + 
        ISNULL(p.[Primer Apellido Paciente],'') + ' ' + 
        ISNULL(p.[Segundo Apellido Paciente],'')
    )) AS [NOMBRE PACIENTE],
    LTRIM(RTRIM(p.[Código SURACUP])) AS SERVICIO,
    p.Hora AS HORAATENCION_RAW,
    p.Hora AS FECHA_ATENCION_RAW,
    p.[Estado PHC] AS [ESTADO PHC_RAW],
    p.Orden,
    p.[Observaciones adicionales PHC] AS obs_phc,
    p.[accion PHC] AS accion_phc,
    p.[Nombre Prestación] AS prestacion_phc,
    p.IPS AS ips_phc,
    LTRIM(RTRIM(p.[Identificación Médico])) AS id_medico_phc,
    LTRIM(RTRIM(p.[Código SURACUP])) AS CUP_PHC
FROM dbo.tbl_citas_phc p WITH (NOLOCK)
WHERE p.Hora >= '{PHC_POLICY_CUTOVER_DATE}'
  AND p.[Identificación Paciente] IS NOT NULL
  AND LTRIM(RTRIM(p.[Identificación Paciente])) <> ''
  AND LTRIM(RTRIM(p.[Código SURACUP])) NOT IN ({sql_excluded_codes})
  AND (
      p.[Estado PHC] IN ('En progreso', 'Asistida sin atención')
      OR (
          p.[Estado PHC] = 'Confirmada'
          AND p.Hora < GETDATE()
          AND LTRIM(RTRIM(ISNULL(p.[accion PHC], ''))) NOT LIKE '%No soportada%'
      )
  )
  -- Cruce de consistencia con tbl_citas_atendidas: Se excluyen citas ya atendidas (asistida = SI y atendidoipsa = SI)
  AND NOT EXISTS (
      SELECT 1 FROM dbo.tbl_citas_atendidas a WITH (NOLOCK)
      WHERE LTRIM(RTRIM(p.[Identificación Paciente])) = LTRIM(RTRIM(a.identificacion))
        AND CAST(p.Hora AS date) = CAST(a.fechaatencion AS date)
        AND a.asistida = 'SI' 
        AND a.atendidoipsa = 'SI'
  )
"""
try:
    df_phc_post = pd.read_sql(query_phc_post, conn_phc)
except Exception as e_post:
    print(f"   [Warning] No se pudo extraer citas PHC post-corte: {e_post}")
    df_phc_post = pd.DataFrame()
conn_phc.close()

if 'NOMBRE PROFESIONAL_LIMPIO' not in df_agenda.columns:
    df_agenda['NOMBRE PROFESIONAL_LIMPIO'] = df_agenda['NOMBRE PROFESIONAL'].apply(apply_fn_limpieza).str.strip()
print(f"   --> Repositorio histórico consolidado: {len(df_agenda):,} filas activas.")

# 2. CONEXIÓN Y EXTRACCIÓN TBL_USUARIOS (BDSVCES)
print("2/5 Extrayendo TBL_USUARIOS desde BDSVCES...")
conn_svces = connect_db("db_svces")
query_usuarios = """
SELECT 
     identificacion AS Cedula, 
     (ISNULL(papellido,'') + ' ' + ISNULL(sapellido,'') + ' ' +
     ISNULL(pnombre,'') + ' ' + ISNULL(snombre,'')) AS Profesional,
     (ISNULL(pnombre,'') + ' ' + ISNULL(snombre,'') + ' ' +
     ISNULL(papellido,'') + ' ' + ISNULL(sapellido,'')) AS Profesional2,
     activo,
     cargo
FROM tbl_usuarios
"""
df_usuarios = pd.read_sql(query_usuarios, conn_svces)
conn_svces.close()

df_usuarios['Profesional'] = df_usuarios['Profesional'].apply(apply_fn_limpieza).str.strip()
df_usuarios['Profesional2'] = df_usuarios['Profesional2'].apply(apply_fn_limpieza).str.strip()
df_usuarios = df_usuarios.sort_values(by='activo', ascending=False).drop_duplicates(subset=['Profesional'])

try:
    df_usuarios.to_pickle("tbl_usuarios_all.pkl")
except Exception:
    pass

print(f"   --> TBL_USUARIOS extraído: {len(df_usuarios):,} filas.")

# MergeUsuarios: Si df_agenda ya contiene los campos de usuario (cargado de caché congelado), se reutilizan directamente.
print("3/5 Uniendo AGENDAWEB y PHC POST-CORTE con TBL_USUARIOS (Inner Join)...")
if 'Cedula' in df_agenda.columns and 'Profesional2' in df_agenda.columns:
    df_merged_hist = df_agenda.copy()
else:
    df_merged_hist = pd.merge(df_agenda, df_usuarios, left_on="NOMBRE PROFESIONAL_LIMPIO", right_on="Profesional", how="inner")
    df_merged_hist['NOMBRE PROFESIONAL'] = df_merged_hist['Profesional2']

if not df_phc_post.empty:
    df_phc_post['ID_CITA'] = df_phc_post['Orden'].astype(str).str.strip()
    df_phc_post['ESTADO PHC'] = df_phc_post['ESTADO PHC_RAW'].apply(clean_estado_phc)
    if 'Orden' in df_merged_hist.columns:
        existing_ord = set(df_merged_hist['Orden'].dropna().astype(str).str.strip())
        df_phc_post = df_phc_post[~df_phc_post['ID_CITA'].isin(existing_ord)].copy()
    is_pend = df_phc_post['ESTADO PHC'].isin(['En progreso', 'Confirmada', 'Asistida sin atención'])
    is_fin = df_phc_post['ESTADO PHC'].isin(['Finalizada', 'Finalizando'])
    is_inas = df_phc_post['ESTADO PHC'] == 'Inasistencia'

    df_phc_post['BINARIO_PENDIENTE'] = np.where(is_pend, 1, 0)
    df_phc_post['BINARIO_ATENDIDA'] = np.where(is_fin, 1, 0)
    df_phc_post['BINARIO_ASISTIDA'] = np.where(is_pend | is_fin, 1, 0)
    df_phc_post['BINARIO_INASISTIDA'] = np.where(is_inas, 1, 0)
    df_phc_post['ASISTIDA'] = np.where(is_pend | is_fin, 'SI', np.where(is_inas, 'NO', ''))
    df_phc_post['ATENDIDA EN IPSA'] = np.where(is_fin, 'SI', np.where(is_pend, 'NO', ''))
    df_phc_post['Cant'] = 1
    df_phc_post['NOMBRE IPS'] = df_phc_post['IPS_RAW'].apply(resolve_ips_name)

    df_users_by_ced = df_usuarios.drop_duplicates(subset=['Cedula'])
    df_merged_post = pd.merge(
        df_phc_post,
        df_users_by_ced[['Cedula', 'Profesional', 'Profesional2', 'activo', 'cargo']],
        left_on="id_medico_phc",
        right_on="Cedula",
        how="inner"
    )
    df_merged_post['NOMBRE PROFESIONAL'] = df_merged_post['Profesional2']
    df_merged_post['NOMBRE PROFESIONAL_LIMPIO'] = df_merged_post['Profesional']
    df_merged = pd.concat([df_merged_hist, df_merged_post], ignore_index=True)
    print(f"   --> Citas post-corte PHC integradas: {len(df_merged_post):,} filas.")
else:
    df_merged = df_merged_hist
    print("   --> Sin citas post-corte registradas aún en PHC (vigente histórico hasta 22/10/2026).")
print(f"   --> Filas tras Inner Join TBL_USUARIOS: {len(df_merged):,} filas.")

# 3. EXTRACCIÓN Y PROCESAMIENTO AUXILIAR_SAP & MEDICOS_SAP (BDSAP)
print("4/5 Extrayendo MEDICOS_SAP y AUXILIAR_SAP desde BDSAP...")
conn_sap = connect_db("db_sap")

query_aux_sap = """
WITH EmpleadosRecientes AS (
    SELECT
        identificacion,
        pnombre + ' ' + snombre + ' ' + papellido + ' ' + sapellido AS Nombre,
        desccencos,
        codempleado,
        descposicion,
        ROW_NUMBER() OVER (
            PARTITION BY codempleado 
            ORDER BY fechabd DESC
        ) AS posicion_reciente
    FROM
        tbl_personalsap
    WHERE
        fechabd >= DATEFROMPARTS(YEAR(GETDATE()) - 1, 1, 1)
)
SELECT
    identificacion,
    Nombre,
    desccencos,
    descposicion,
    codempleado
FROM
    EmpleadosRecientes
WHERE
    posicion_reciente = 1
"""
df_aux_sap = pd.read_sql(query_aux_sap, conn_sap)

# Unpivot months for AUXILIAR_SAP (ID SAP 1, 2, 3)
now_dt = datetime.datetime.now()
m1_date = (now_dt.replace(day=1) - datetime.timedelta(days=1)).replace(day=1)
m2_date = now_dt.replace(day=1)
m3_date = (now_dt.replace(day=28) + datetime.timedelta(days=10)).replace(day=1)

dates_info = [(str(dt.year), MESES_ES[dt.month]) for dt in [m1_date, m2_date, m3_date]]
aux_rows = []
if not df_aux_sap.empty:
    for r in df_aux_sap.itertuples(index=False):
        ident = getattr(r, "identificacion")
        nom = getattr(r, "Nombre")
        pos = getattr(r, "descposicion")
        cencos = getattr(r, "desccencos")
        for ano, mes_nom in dates_info:
            aux_rows.append({
                "identificacion": ident,
                "Nombre": nom,
                "Cargo": pos,
                "desccencos": cencos,
                "ced_año_mes": f"{ident}_{ano}_{mes_nom}"
            })
df_aux_proc = pd.DataFrame(aux_rows)

query_med_sap = """
SELECT
    codempleado,
    identificacion,
    papellido + ' ' + sapellido + ' ' + pnombre + ' ' + snombre AS Nombre,
    descposicion AS Cargo,
    fecing AS fecha_ingreso,
    estado,
    grupopersonal,
    horasvinc,
    fecret AS fecha_retiro,
    desccencos,
    fechabd
FROM
    tbl_personalsap
WHERE
    fechabd >= DATEFROMPARTS(YEAR(GETDATE()), 1, 1)
"""
df_med_sap = pd.read_sql(query_med_sap, conn_sap)
conn_sap.close()

df_med_sap['FECHA'] = pd.to_datetime(df_med_sap['fechabd'])
df_med_sap['Año'] = df_med_sap['FECHA'].dt.year.astype(str)
df_med_sap['Nombre del mes'] = df_med_sap['FECHA'].dt.month.map(MESES_ES)
df_med_sap['ced_año_mes'] = df_med_sap['identificacion'].astype(str) + "_" + df_med_sap['Año'] + "_" + df_med_sap['Nombre del mes']

# Combine MEDICOS_SAP + AUXILIAR_SAP
df_medicos_combined = pd.concat([df_med_sap[['ced_año_mes', 'desccencos']], df_aux_proc[['ced_año_mes', 'desccencos']]])
df_medicos_combined = df_medicos_combined.drop_duplicates(subset=['ced_año_mes'])
print(f"   --> MEDICOS_SAP combinado: {len(df_medicos_combined):,} filas.")

# Crear llave ID_año_mes en AGENDAWEB
df_merged['FECHA DE ATENCION'] = pd.to_datetime(df_merged['FECHA DE ATENCION'])
df_merged['Año'] = df_merged['FECHA DE ATENCION'].dt.year.astype(str)
df_merged['Mes_Num'] = df_merged['FECHA DE ATENCION'].dt.month
df_merged['Nombre del mes'] = df_merged['Mes_Num'].map(MESES_ES)
df_merged['ID_año_mes'] = df_merged['Cedula'].astype(str) + "_" + df_merged['Año'] + "_" + df_merged['Nombre del mes']

# Left Join MEDICOS_SAP para no excluir citas válidas de médicos en tbl_usuarios
print("5/5 Uniendo AGENDAWEB con MEDICOS_SAP (Left Join)...")
cols_to_drop = [c for c in df_merged.columns if c in ['ced_año_mes', 'desccencos'] or c.startswith(('ced_año_mes_', 'desccencos_'))]
if cols_to_drop:
    df_merged = df_merged.drop(columns=cols_to_drop)
df_final = pd.merge(df_merged, df_medicos_combined, left_on="ID_año_mes", right_on="ced_año_mes", how="left")

# Normalizar y estandarizar cencos_medico a partir de desccencos para todas las citas (incluyendo post-corte PHC)
if 'desccencos' in df_final.columns:
    df_final['cencos_medico'] = df_final['desccencos'].apply(clean_cencos_medico)
elif 'cencos_medico' not in df_final.columns:
    df_final['cencos_medico'] = 'No asignado'

# Formatear columnas finales y limpiar textos
df_final['NOMBRE PACIENTE'] = df_final['NOMBRE PACIENTE'].apply(apply_fn_limpieza).str.title()
df_final['NOMBRE PROFESIONAL'] = df_final['NOMBRE PROFESIONAL'].apply(apply_fn_limpieza).str.title()
df_final['NOMBRE IPS'] = df_final['NOMBRE IPS'].apply(clean_ips)
df_final['PROGRAMA'] = df_final['SERVICIO'].apply(clean_programa)
df_final = df_final[~df_final['PROGRAMA'].astype(str).str.strip().str.startswith((
    "Procedimientos Menores", "Procedimientos Dermatologia", "Programa de Anticoagulación",
    "Control Grupal CYD", "Ingreso Programa Dislipidemia", "Control Programa Dislipidemia"
))].copy()
if 'SERVICIO' in df_final.columns:
    df_final = df_final[~df_final['SERVICIO'].astype(str).str.strip().isin(CODIGOS_EXCLUIDOS_SERVICIO)].copy()

# Retirar profesionales especialistas (Ginecólogos, Pediatras, Ortopedistas, Internistas) y sus programas asociados
mask_retirados = df_final.apply(lambda r: is_especialista_retirado(r.get('cargo'), r.get('PROGRAMA'), r.get('SERVICIO')), axis=1)
df_final = df_final[~mask_retirados].copy()

mask_esp = df_final['PROGRAMA'].apply(is_programa_especialistas)
if 'cargo' in df_final.columns:
    is_med_gen = df_final['cargo'].astype(str).str.lower().str.contains('general', na=False)
    mask_esp = mask_esp & (~is_med_gen)

needs_recovery = (~mask_esp) & (df_final['NOMBRE IPS'] == 'Especialistas')
if needs_recovery.any():
    def _recover_final(r):
        raw = r.get("IPS_RAW")
        if pd.notna(raw) and str(raw).strip() not in ['', 'nan', 'None']:
            s = resolve_ips_name(str(raw).strip())
            if s and s not in ["Sede Sin Nombre", "Especialistas"]: return s
        phc = r.get("ips_phc")
        if pd.notna(phc) and str(phc).strip() not in ['', 'nan', 'None']:
            s = resolve_ips_name(str(phc).strip())
            if s and s not in ["Sede Sin Nombre", "Especialistas"]: return s
        desc = r.get("desccencos")
        if pd.notna(desc) and str(desc).strip() not in ['', 'nan', 'None']:
            s = clean_ips(str(desc).strip())
            if s and s not in ["Sede Sin Nombre", "Especialistas"]: return s
        return r.get("NOMBRE IPS", "Sede Sin Nombre")
    df_final.loc[needs_recovery, 'NOMBRE IPS'] = df_final[needs_recovery].apply(_recover_final, axis=1)

df_final.loc[mask_esp, 'NOMBRE IPS'] = 'Especialistas'
if 'ESTADO PHC' in df_final.columns:
    df_final['ESTADO PHC'] = df_final['ESTADO PHC'].apply(clean_estado_phc)
else:
    df_final['ESTADO PHC'] = 'Confirmada'

df_final['Día'] = df_final['FECHA DE ATENCION'].dt.day
df_final['Quincena'] = np.where(df_final['Día'] <= 15, "1ra Quincena", "2da Quincena")

# Deduplicar por ID_CITA
df_final = df_final.sort_values(by=['DOCUMENTO', 'FECHA DE ATENCION', 'HORA DE ATENCION'])
df_final = df_final.drop_duplicates(subset=['ID_CITA'])

print(f"\n=======================================================")
print(f" RESULTADO FINAL DEL PROCESAMIENTO ETL SQL REAL:")
print(f" Total filas procesadas: {len(df_final):,}")
print(f" Total pendientes globales: {df_final['BINARIO_PENDIENTE'].sum():,}")

max_month = df_final['FECHA DE ATENCION'].max().replace(day=1)
df_ult_mes = df_final[df_final['FECHA DE ATENCION'] >= max_month]
print(f" Total pendientes en el último mes ({max_month.strftime('%Y-%m')}): {df_ult_mes['BINARIO_PENDIENTE'].sum():,}")
print(f"=======================================================\n")

# Extracción de totales de historias generadas y registros 'En progreso' desde SQL Server para métricas históricas precisas
print("   --> Extrayendo totales de historias generadas (tbl_citas_atendidas y tbl_citas_phc)...")
conn_totals = connect_db("db_agendaweb", timeout=60)

# 1. Totales históricos de tbl_citas_atendidas (hasta HISTORICAL_MAX_DATE)
sql_excluded_codes = ', '.join(f"'{c}'" for c in sorted(CODIGOS_EXCLUIDOS_SERVICIO))
query_atend_totals = f"""
SELECT 
    nombreips AS ips_raw,
    profesional,
    codigoservicio,
    YEAR(fechaatencion) AS Año,
    MONTH(fechaatencion) AS mes_num,
    CASE WHEN DAY(fechaatencion) <= 15 THEN '1ra Quincena' ELSE '2da Quincena' END AS Quincena,
    COUNT(*) AS total_citas,
    SUM(CASE WHEN asistida = 'SI' AND (atendidoipsa IS NULL OR atendidoipsa != 'SI') THEN 1 ELSE 0 END) AS en_progreso
FROM dbo.tbl_citas_atendidas WITH (NOLOCK)
WHERE fechaatencion >= DATEFROMPARTS(YEAR(GETDATE()) - 1, 1, 1)
  AND fechaatencion <= '{HISTORICAL_MAX_DATE}'
  AND codigoservicio IS NOT NULL
  AND codigoservicio NOT IN ({sql_excluded_codes})
GROUP BY nombreips, profesional, codigoservicio, YEAR(fechaatencion), MONTH(fechaatencion), CASE WHEN DAY(fechaatencion) <= 15 THEN '1ra Quincena' ELSE '2da Quincena' END
"""
try:
    df_t_atend = pd.read_sql(query_atend_totals, conn_totals)
except Exception as e_at:
    print(f"   [Warning] Error extrayendo totales de citas atendidas: {e_at}")
    df_t_atend = pd.DataFrame()

# 2. Totales post-corte de tbl_citas_phc (octubre y noviembre)
query_phc_totals = f"""
WITH PhcBase AS (
    SELECT 
        IPS,
        LTRIM(RTRIM([Identificación Médico])) AS id_medico,
        LTRIM(RTRIM([Código SURACUP])) AS cod_cup,
        Hora,
        [Estado PHC],
        [accion PHC],
        CASE WHEN EXISTS (
            SELECT 1 FROM dbo.tbl_citas_atendidas a WITH (NOLOCK)
            WHERE LTRIM(RTRIM(tbl_citas_phc.[Identificación Paciente])) = LTRIM(RTRIM(a.identificacion))
              AND CAST(tbl_citas_phc.Hora AS date) = CAST(a.fechaatencion AS date)
              AND a.asistida = 'SI' AND a.atendidoipsa = 'SI'
        ) THEN 1 ELSE 0 END AS es_atendida_agendaweb
    FROM dbo.tbl_citas_phc WITH (NOLOCK)
    WHERE Hora >= '{PHC_POLICY_CUTOVER_DATE}'
      AND [Identificación Paciente] IS NOT NULL
      AND LTRIM(RTRIM([Identificación Paciente])) <> ''
      AND LTRIM(RTRIM([Código SURACUP])) NOT IN ({sql_excluded_codes})
      AND (
          [Estado PHC] IN ('Finalizada', 'Finalizando', 'En progreso', 'Asistida sin atención')
          OR (
              [Estado PHC] = 'Confirmada'
              AND Hora < GETDATE()
              AND LTRIM(RTRIM(ISNULL([accion PHC], ''))) NOT LIKE '%No soportada%'
          )
      )
)
SELECT 
    IPS AS ips_raw,
    id_medico AS cedula_prof,
    cod_cup AS codigoservicio,
    YEAR(Hora) AS Año,
    MONTH(Hora) AS mes_num,
    CASE WHEN DAY(Hora) <= 15 THEN '1ra Quincena' ELSE '2da Quincena' END AS Quincena,
    SUM(CASE 
        WHEN [Estado PHC] IN ('Finalizada', 'Finalizando', 'En progreso', 'Asistida sin atención') THEN 1 
        WHEN [Estado PHC] = 'Confirmada' AND Hora < GETDATE() AND LTRIM(RTRIM(ISNULL([accion PHC], ''))) NOT LIKE '%No soportada%' THEN 1
        ELSE 0 
    END) AS total_citas,
    SUM(CASE 
        WHEN [Estado PHC] IN ('En progreso', 'Asistida sin atención') AND es_atendida_agendaweb = 0 THEN 1 
        WHEN [Estado PHC] = 'Confirmada' AND Hora < GETDATE() AND LTRIM(RTRIM(ISNULL([accion PHC], ''))) NOT LIKE '%No soportada%' AND es_atendida_agendaweb = 0 THEN 1
        ELSE 0 
    END) AS en_progreso
FROM PhcBase
GROUP BY IPS, id_medico, cod_cup, YEAR(Hora), MONTH(Hora), CASE WHEN DAY(Hora) <= 15 THEN '1ra Quincena' ELSE '2da Quincena' END
"""
try:
    df_totals_phc = pd.read_sql(query_phc_totals, conn_totals)
except Exception as e_tot:
    print(f"   [Warning] Error extrayendo totales de citas PHC: {e_tot}")
    df_totals_phc = pd.DataFrame()
conn_totals.close()

list_totals = []
if not df_t_atend.empty:
    df_u_by_prof = df_usuarios.drop_duplicates(subset=['Profesional']).copy()
    df_t_atend['prof_clean'] = df_t_atend['profesional'].apply(apply_fn_limpieza).str.strip()
    df_t_atend = pd.merge(df_t_atend, df_u_by_prof[['Profesional', 'Cedula', 'Profesional2', 'cargo']], left_on='prof_clean', right_on='Profesional', how='inner')
    df_t_atend['NOMBRE PROFESIONAL'] = df_t_atend['Profesional2'].apply(apply_fn_limpieza).str.title()
    df_t_atend['NOMBRE IPS'] = df_t_atend['ips_raw'].apply(resolve_ips_name).apply(clean_ips)
    df_t_atend['PROGRAMA'] = df_t_atend['codigoservicio'].apply(clean_programa)
    df_t_atend = df_t_atend[~df_t_atend['PROGRAMA'].astype(str).str.strip().str.startswith(("Procedimientos Menores", "Procedimientos Dermatologia", "Programa de Anticoagulación"))].copy()
    if 'codigoservicio' in df_t_atend.columns:
        df_t_atend = df_t_atend[~df_t_atend['codigoservicio'].astype(str).str.strip().isin(CODIGOS_EXCLUIDOS_SERVICIO)].copy()
    df_t_atend['Nombre del mes'] = df_t_atend['mes_num'].map(MESES_ES)
    df_t_atend['Año'] = df_t_atend['Año'].astype(str)

    # Retirar especialistas y programas asociados
    mask_ret_at = df_t_atend.apply(lambda r: is_especialista_retirado(r.get('cargo'), r.get('PROGRAMA'), r.get('codigoservicio')), axis=1)
    df_t_atend = df_t_atend[~mask_ret_at].copy()

    mask_esp_at = df_t_atend['PROGRAMA'].apply(is_programa_especialistas)
    if 'cargo' in df_t_atend.columns:
        is_med_gen = df_t_atend['cargo'].astype(str).str.lower().str.contains('general', na=False)
        mask_esp_at = mask_esp_at & (~is_med_gen)
    df_t_atend.loc[mask_esp_at, 'NOMBRE IPS'] = 'Especialistas'
    list_totals.append(df_t_atend)

if not df_totals_phc.empty:
    df_users_by_ced_tot = df_usuarios.drop_duplicates(subset=['Cedula']).copy()
    df_users_by_ced_tot['Cedula_clean'] = df_users_by_ced_tot['Cedula'].astype(str).str.strip()
    df_totals_phc['cedula_prof'] = df_totals_phc['cedula_prof'].astype(str).str.strip()
    df_totals_phc = pd.merge(
        df_totals_phc,
        df_users_by_ced_tot[['Cedula_clean', 'Profesional2', 'cargo']],
        left_on='cedula_prof',
        right_on='Cedula_clean',
        how='inner'
    )
    df_totals_phc['NOMBRE PROFESIONAL'] = df_totals_phc['Profesional2'].apply(apply_fn_limpieza).str.title()
    df_totals_phc['Cedula'] = df_totals_phc['cedula_prof']
    df_totals_phc['NOMBRE IPS'] = df_totals_phc['ips_raw'].apply(resolve_ips_name).apply(clean_ips)
    df_totals_phc['PROGRAMA'] = df_totals_phc['codigoservicio'].apply(clean_programa)
    df_totals_phc = df_totals_phc[~df_totals_phc['PROGRAMA'].astype(str).str.strip().str.startswith(("Procedimientos Menores", "Procedimientos Dermatologia", "Programa de Anticoagulación"))].copy()
    if 'codigoservicio' in df_totals_phc.columns:
        df_totals_phc = df_totals_phc[~df_totals_phc['codigoservicio'].astype(str).str.strip().isin(CODIGOS_EXCLUIDOS_SERVICIO)].copy()
    df_totals_phc['Nombre del mes'] = df_totals_phc['mes_num'].map(MESES_ES)
    df_totals_phc['Año'] = df_totals_phc['Año'].astype(str)

    # Retirar especialistas y programas asociados
    mask_ret_tot = df_totals_phc.apply(lambda r: is_especialista_retirado(r.get('cargo'), r.get('PROGRAMA'), r.get('codigoservicio')), axis=1)
    df_totals_phc = df_totals_phc[~mask_ret_tot].copy()

    mask_esp_tot = df_totals_phc['PROGRAMA'].apply(is_programa_especialistas)
    if 'cargo' in df_totals_phc.columns:
        is_med_gen_tot = df_totals_phc['cargo'].astype(str).str.lower().str.contains('general', na=False)
        mask_esp_tot = mask_esp_tot & (~is_med_gen_tot)
    df_totals_phc.loc[mask_esp_tot, 'NOMBRE IPS'] = 'Especialistas'
    list_totals.append(df_totals_phc)

if list_totals:
    cols = ['NOMBRE IPS', 'NOMBRE PROFESIONAL', 'PROGRAMA', 'Año', 'Nombre del mes', 'Quincena', 'Cedula', 'total_citas', 'en_progreso']
    df_totals_combined = pd.concat([df_sub[cols] for df_sub in list_totals], ignore_index=True)
    df_totals_all = df_totals_combined.groupby(
        ['NOMBRE IPS', 'NOMBRE PROFESIONAL', 'PROGRAMA', 'Año', 'Nombre del mes', 'Quincena', 'Cedula'],
        as_index=False
    ).agg(
        total_citas=('total_citas', 'sum'),
        en_progreso=('en_progreso', 'sum')
    )
    print(f"   --> Totales combinados construidos exitosamente: {len(df_totals_all):,} agrupaciones.")
else:
    df_totals_all = pd.DataFrame()

# Actualizar novedades médicas desde BDAGENDAS.dbo.tbl_agendasmed
print("--> Consultando novedades médicas en BDAGENDAS.dbo.tbl_agendasmed (asistio IN ('N', 'P'), anulado = 'N')...")
try:
    conn_agendas = connect_db("db_agendaweb")
    q_nov = """
    SELECT 
        LTRIM(RTRIM(identificacion)) as identificacion,
        CAST(fechaagenda AS date) as fechaagenda,
        ISNULL(hiniausencia, hini) as hiniausencia,
        ISNULL(hfinausencia, hfin) as hfinausencia,
        asistio,
        motivo
    FROM BDAGENDAS.dbo.tbl_agendasmed WITH (NOLOCK)
    WHERE asistio IN ('N', 'P')
      AND anulado = 'N'
      AND (hiniausencia IS NOT NULL OR hini IS NOT NULL)
      AND fechaagenda >= '2026-01-01'
    """
    df_novedades = pd.read_sql(q_nov, conn_agendas)
    conn_agendas.close()
    df_novedades.to_pickle("novedades_agendasmed.pkl")
    print(f"    Novedades médicas actualizadas exitosamente: {len(df_novedades):,} registros.")
except Exception as e_nov:
    print(f"    [Aviso] No se pudieron refrescar novedades médicas de BDAGENDAS: {e_nov}")

# Guardar resultado en sql_cache.pkl usando paquete estructurado
from etl_processor import ETLProcessor
from google_sheets import regenerate_static_api, fetch_feedback_from_google_sheets

print("--> Sincronizando auditorías recientes desde Google Sheets...")
try:
    fb_synced = fetch_feedback_from_google_sheets()
    print(f"    Auditorías sincronizadas exitosamente ({len(fb_synced):,} registros).")
    import gzip
    out_fb = os.path.join("static", "api", "feedback.json")
    with open(out_fb, "w", encoding="utf-8") as f_fb:
        json.dump(fb_synced, f_fb, ensure_ascii=False, indent=2)
    with open(out_fb + ".gz", "wb") as f_gz:
        f_gz.write(gzip.compress(json.dumps(fb_synced, ensure_ascii=False, separators=(',', ':')).encode("utf-8"), compresslevel=9))
    print(f"    Exportado {out_fb} y .gz ({os.path.getsize(out_fb):,} B / {os.path.getsize(out_fb + '.gz'):,} B).")
except Exception as e_fb:
    print(f"    [Aviso] No se pudo sincronizar Google Sheets en este paso: {e_fb}")

etl_inst = ETLProcessor(autostart=False)
lean_pack = etl_inst._build_lean_cache_package(df_final, df_usuarios=df_usuarios, max_fecha_phc=max_phc_date_str, df_totales=df_totals_all)

with open("sql_cache.pkl", "wb") as f:
    pickle.dump(lean_pack, f)
print(f"Guardado sql_cache.pkl exitosamente ({time.time() - start_time:.2f}s)!")

regenerate_static_api(processor=etl_inst, pack=lean_pack)
print("Archivos JSON en static/api regenerados exitosamente!")

# Actualizar db_signature.json
try:
    sig = etl_inst._get_sql_signature()
    if sig:
        with open("db_signature.json", "w", encoding="utf-8") as f_sig:
            json.dump(sig, f_sig, ensure_ascii=False, indent=2)
        print("db_signature.json actualizado exitosamente!")
except Exception as e_sig:
    print(f"Aviso al actualizar db_signature.json: {e_sig}")



