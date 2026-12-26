import { jsPDF } from "jspdf";
import type {
  CropPredictionResponse,
  DiseasePredictionResponse,
  SoilAnalyzeResponse,
} from "@/types/api";

function addHeader(doc: jsPDF, title: string): number {
  doc.setFillColor(22, 101, 52);
  doc.rect(0, 0, 210, 28, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text("AgriSense AI", 14, 13);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(title, 14, 21);
  doc.setTextColor(15, 36, 23);
  return 38;
}

function addWrappedBlock(doc: jsPDF, label: string, body: string, y: number): number {
  let cursor = y;
  if (cursor > 265) {
    doc.addPage();
    cursor = 20;
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(label, 14, cursor);
  cursor += 5.5;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const lines = doc.splitTextToSize(body, 182) as string[];
  doc.text(lines, 14, cursor);
  return cursor + lines.length * 4.8 + 5;
}

export function exportCropReportPdf(result: CropPredictionResponse): void {
  const doc = new jsPDF();
  let y = addHeader(doc, "Module 1: Crop Recommendation Report");
  const dateStr = new Date().toLocaleString();

  y = addWrappedBlock(doc, "Generated On", dateStr, y);
  y = addWrappedBlock(
    doc,
    "Recommended Crop (ML Dataset Prediction)",
    `${result.recommended_crop ?? "Unavailable"} | Confidence: ${
      result.confidence !== null ? `${(result.confidence * 100).toFixed(1)}%` : "N/A"
    }`,
    y
  );
  y = addWrappedBlock(
    doc,
    "Model Metadata",
    `Algorithm: ${result.model_name ?? "N/A"} | Version: ${result.model_version ?? "N/A"}${
      result.evaluated_test_accuracy !== null
        ? ` | Held-Out Test Accuracy: ${(result.evaluated_test_accuracy * 100).toFixed(1)}%`
        : ""
    }`,
    y
  );
  const s = result.input_summary;
  y = addWrappedBlock(
    doc,
    "Input Parameters",
    `N: ${s.nitrogen_kg_ha} kg/ha | P: ${s.phosphorus_kg_ha} kg/ha | K: ${s.potassium_kg_ha} kg/ha | Temp: ${s.temperature_c} °C | Humidity: ${s.humidity_pct}% | pH: ${s.ph} | Rainfall: ${s.rainfall_mm} mm`,
    y
  );
  if (result.top_predictions.length > 0) {
    const ranked = result.top_predictions
      .map(
        (p) =>
          `#${p.rank} ${p.crop}${p.confidence !== null ? ` (${(p.confidence * 100).toFixed(1)}%)` : ""}`
      )
      .join("   ");
    y = addWrappedBlock(doc, "Top Ranked Crops", ranked, y);
  }
  y = addWrappedBlock(doc, "Dataset Model Note", result.dataset_prediction_note, y);
  if (result.general_crop_explanation) {
    addWrappedBlock(doc, "General Agronomic Guidance (Separate from ML Score)", result.general_crop_explanation, y);
  }

  doc.save(`AgriSense-Crop-Report-${Date.now()}.pdf`);
}

export function exportDiseaseReportPdf(result: DiseasePredictionResponse): void {
  const doc = new jsPDF();
  let y = addHeader(doc, "Module 2: Plant Disease Screening Report");

  y = addWrappedBlock(doc, "Generated On", new Date().toLocaleString(), y);
  y = addWrappedBlock(doc, "Analyzed Image", result.image_filename, y);
  y = addWrappedBlock(
    doc,
    "Screening Result",
    `Class: ${result.predicted_class ?? "Withheld / Unavailable"} | Crop: ${
      result.crop_name ?? "N/A"
    } | Condition: ${result.disease_name ?? "N/A"} | Confidence: ${
      result.confidence !== null ? `${(result.confidence * 100).toFixed(1)}%` : "N/A"
    }`,
    y
  );
  if (result.basic_symptoms) {
    y = addWrappedBlock(doc, "Observed Symptom Profile", result.basic_symptoms, y);
  }
  if (result.prevention_guidance) {
    y = addWrappedBlock(doc, "General Prevention Guidance", result.prevention_guidance, y);
  }
  if (result.warnings.length > 0) {
    y = addWrappedBlock(doc, "Warnings", result.warnings.join(" | "), y);
  }
  addWrappedBlock(doc, "Important Medical / Pathology Disclaimer", result.disclaimer, y);

  doc.save(`AgriSense-Disease-Report-${Date.now()}.pdf`);
}

export function exportSoilReportPdf(result: SoilAnalyzeResponse): void {
  const doc = new jsPDF();
  let y = addHeader(doc, "Module 4: Soil & Fertilizer Advisory Report");

  y = addWrappedBlock(doc, "Generated On", new Date().toLocaleString(), y);
  y = addWrappedBlock(
    doc,
    "Crop & Soil Profile",
    `Crop: ${result.crop_type} | Soil Type: ${result.soil_type ?? "Not specified"} | pH: ${result.ph} (${
      result.ph_classification
    })${result.organic_carbon_status ? ` | Organic Carbon: ${result.organic_carbon_status}` : ""}`,
    y
  );
  const nutrients = result.nutrient_evaluations
    .map((n) => `${n.nutrient}: ${n.value} ${n.unit} [${n.status}] (${n.reference_range})`)
    .join("\n");
  y = addWrappedBlock(doc, "Nutrient Status", nutrients, y);
  y = addWrappedBlock(doc, "Soil Health Observations", result.soil_health_observations.join("\n"), y);
  y = addWrappedBlock(doc, "Organic Amendments", result.organic_amendments.join("\n"), y);
  y = addWrappedBlock(doc, "Fertilizer Guidance", result.fertilizer_guidance.join("\n"), y);
  y = addWrappedBlock(doc, "Safety Warnings", result.safety_warnings.join("\n"), y);
  addWrappedBlock(doc, "Documented References", result.references.join("\n"), y);

  doc.save(`AgriSense-Soil-Report-${Date.now()}.pdf`);
}
