import { Position, Substitute, ProcessStatus } from "../../types";

import PptxGenJS from 'pptxgenjs';

/**
 * Genera y descarga una presentación profesional de PowerPoint con resultados detallados.
 * Implementa paginación manual para tablas extensas y validación robusta de datos.
 */
export const generatePresentation = async (positions: Position[], substitutes: Substitute[], year: string = '2026'): Promise<void> => {
  if (typeof PptxGenJS === 'undefined') {
    alert("La librería PptxGenJS no está disponible. Verifique su conexión.");
    return;
  }

  try {
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';

    const COLORS = {
      IMSS_GREEN: "135338",
      IMSS_GOLD: "B69255",
      WHITE: "FFFFFF",
      TEXT_DARK: "1E293B",
      BG_LIGHT: "F8FAFC",
      BORDER: "CBD5E1"
    };

    const now = new Date();
    // Fix: Changed invalid '20' to 'numeric' for the 'day' property in toLocaleDateString options.
    const dateStr = now.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
    const timeStr = now.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

    // --- SLIDE 1: PORTADA ---
    const slidePortada = pptx.addSlide();
    slidePortada.background = { color: COLORS.IMSS_GREEN };

    slidePortada.addText("INFORME EJECUTIVO", {
      x: 0, y: 2.2, w: "100%", align: "center", fontSize: 24, color: COLORS.IMSS_GOLD, bold: true, charSpacing: 4
    });
    slidePortada.addText(`DRAFT MÉDICO BCS ${year}`, {
      x: 0, y: 3.0, w: "100%", align: "center", fontSize: 44, color: COLORS.WHITE, bold: true
    });
    slidePortada.addText(`Generado: ${dateStr} • ${timeStr}`, {
      x: 0, y: 4.2, w: "100%", align: "center", fontSize: 14, color: COLORS.WHITE, italic: true
    });
    slidePortada.addText("Fuente: Sistema IMSS BCS Recruitment", {
      x: 0, y: 5.2, w: "100%", align: "center", fontSize: 10, color: COLORS.WHITE
    });

    // --- SLIDE 2: RESUMEN EJECUTIVO (KPIs) ---
    const vacantCount = (positions || []).filter(p => p.status === 'AVAILABLE').length;
    const assignedCount = (positions || []).filter(p => p.status === 'ASSIGNED').length;
    const totalPos = (positions || []).length || 1;
    const coverage = Math.round((assignedCount / totalPos) * 100);
    const subCount = (substitutes || []).length;

    const slideKPI = pptx.addSlide();
    slideKPI.addText("Estado Actual del Reclutamiento", { x: 0.5, y: 0.4, w: 9, fontSize: 28, color: COLORS.IMSS_GREEN, bold: true });

    const kpis = [
      { label: "VACANTES LIBRES", val: vacantCount, color: COLORS.IMSS_GOLD },
      { label: "MÉDICOS CAPTADOS (BASE)", val: assignedCount, color: COLORS.IMSS_GREEN },
      { label: "CARTERA SUPLENCIA", val: subCount, color: "2563EB" },
      { label: "% COBERTURA TOTAL", val: `${coverage}%`, color: COLORS.TEXT_DARK }
    ];

    kpis.forEach((k, i) => {
      const xPos = 0.5 + (i * 2.3);
      slideKPI.addShape(pptx.ShapeType.rect, { x: xPos, y: 1.5, w: 2.1, h: 2.5, fill: { color: COLORS.BG_LIGHT } });
      slideKPI.addText(k.label, { x: xPos, y: 1.8, w: 2.1, fontSize: 10, align: "center", bold: true, color: "64748B" });
      slideKPI.addText(k.val.toString(), { x: xPos, y: 2.8, w: 2.1, fontSize: 48, bold: true, align: "center", color: k.color });
    });

    // --- FUNCIÓN AUXILIAR PARA TABLAS PAGINADAS ---
    const createPagedTable = (title: string, data: any[][], headers: any[]) => {
      if (!data || data.length === 0) {
        const emptySlide = pptx.addSlide();
        emptySlide.addText(title, { x: 0.5, y: 0.4, w: 9, fontSize: 20, color: COLORS.IMSS_GREEN, bold: true });
        emptySlide.addText("Sin datos disponibles para este apartado.", { x: 0.5, y: 2.5, w: 9, align: "center", fontSize: 18, color: "94A3B8" });
        return;
      }

      const rowsPerSlide = 14;
      const totalPages = Math.ceil(data.length / rowsPerSlide);

      for (let i = 0; i < totalPages; i++) {
        const slide = pptx.addSlide();
        const pageTitle = totalPages > 1 ? `${title} (${i + 1}/${totalPages})` : title;
        slide.addText(pageTitle, { x: 0.5, y: 0.3, w: 9, fontSize: 18, color: COLORS.IMSS_GREEN, bold: true });

        const start = i * rowsPerSlide;
        const end = start + rowsPerSlide;
        const pageData = [headers, ...data.slice(start, end)];

        slide.addTable(pageData, {
          x: 0.5, y: 0.8, w: 9.0,
          fontSize: 9,
          border: { pt: 0.5, color: COLORS.BORDER },
          fill: {color: COLORS.WHITE},
          color: COLORS.TEXT_DARK,
          valign: "middle",
          autoPage: false // Lo manejamos nosotros manualmente para control total
        });
      }
    };

    // --- LISTADO 1: VACANTES QUE QUEDAN ---
    const vacantesLibres = (positions || []).filter(p => p.status === 'AVAILABLE');
    const headersVacantes = [
      { text: "No. Plaza", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Especialidad", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Unidad Médica", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Localidad", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Turno", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Contrato", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } }
    ];
    const rowsVacantes = vacantesLibres.map(p => [
      p.id || "--",
      p.specialty || "--",
      p.medicalUnit || "--",
      p.location || "--",
      p.shift || "--",
      p.contractType || "--"
    ]);
    createPagedTable("Vacantes que quedan", rowsVacantes, headersVacantes);

    // --- LISTADO 2: MÉDICOS CAPTADOS CON PLAZA ---
    const medicosCaptados = (positions || []).filter(p => p.status === 'ASSIGNED');
    const headersCaptados = [
      { text: "Nombre Completo", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Especialidad", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Unidad", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Tipo", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "Turno", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } },
      { text: "No. Plaza", options: { fill: COLORS.IMSS_GREEN, color: COLORS.WHITE, bold: true } }
    ];
    const rowsCaptados = medicosCaptados.map(p => [
      p.assignment?.fullName || "SIN NOMBRE",
      p.specialty || "--",
      p.medicalUnit || "--",
      p.assignment?.source || "Externo",
      p.shift || "--",
      p.id || "--"
    ]);
    createPagedTable("Médicos captados con plaza", rowsCaptados, headersCaptados);

    // --- LISTADO 3: SUPLENTES CAPTADOS ---
    const headersSuplentes = [
      { text: "Nombre Completo", options: { fill: "2563EB", color: COLORS.WHITE, bold: true } },
      { text: "Especialidad", options: { fill: "2563EB", color: COLORS.WHITE, bold: true } },
      { text: "Tipo", options: { fill: "2563EB", color: COLORS.WHITE, bold: true } },
      { text: "Zona", options: { fill: "2563EB", color: COLORS.WHITE, bold: true } },
      { text: "Matrícula", options: { fill: "2563EB", color: COLORS.WHITE, bold: true } }
    ];
    const rowsSuplentes = (substitutes || []).map(s => [
      s.name || "--",
      s.specialty || "--",
      s.source || "Externo",
      s.zone || "--",
      s.matricula || "--"
    ]);
    createPagedTable("Suplentes captados", rowsSuplentes, headersSuplentes);

    // --- DESCARGA ---
    const fileName = `Reporte_Draft_BCS_${year}_${now.getTime()}.pptx`;
    await pptx.writeFile({ fileName });

  } catch (error) {
    console.error("PPTX Error:", error);
    alert("Error al generar el PowerPoint. Por favor intente de nuevo.");
  }
};
