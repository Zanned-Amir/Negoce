import { useEffect, useMemo, useState } from "react";
import { Building2, Upload, Trash2, Save } from "lucide-react";

import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import InvoiceTemplate from "@/features/invoice/components/InvoiceTemplate";
import type {
  InvoiceLogoPosition,
  InvoiceTemplateVariant,
} from "@/features/invoice/components/InvoiceTemplate";
import {
  useAppConfig,
  useDeleteAppLogo,
  useUpdateAppConfig,
  useUploadAppLogo,
} from "@/features/app-config/hooks";
import type { AppConfigData } from "@/features/app-config/types";
import type { InvoiceData } from "@/features/invoice/types";

const PREVIEW_INVOICE_DATA: InvoiceData = {
  meta: {
    blNum: "PREVIEW-BL-001",
    date: new Date().toLocaleDateString("fr-TN"),
    client: "CLI-001",
    magasin: "Client Preview",
    adresse: "Adresse client preview",
    mf: "1234567/A/B/C/000",
    rc: "RC-0001",
    company: "Default Company",
    commercial: "Commercial Preview",
    localite: "Djerba",
    gouvern: "Medenine",
  },
  items: [
    {
      index: 1,
      code: "P-001",
      produit: "Produit Demo",
      qty: 2,
      puHT: 10,
      puTTC: 11.9,
      tva: 19,
      pTva: 1.9,
      total: 23.8,
      totalHT: 20,
      remise: 0,
      taux: "0%",
    },
  ],
  totalHT: 20,
  totalTVA: 3.8,
  totalTTC: 23.8,
  totalRemise: 0,
  netAPayer: 24.8,
  timbre: 1,
  tvaMap: {
    "19%": { base: 20, tva: 3.8 },
  },
};

export default function ConfigPage() {
  const configQuery = useAppConfig();
  const updateConfig = useUpdateAppConfig();
  const uploadLogo = useUploadAppLogo();
  const deleteLogo = useDeleteAppLogo();

  const [form, setForm] = useState({
    app_name: "",
    tva_number: "",
    email: "",
    phone_number: "",
    adresse: "",
    is_under_maintenance: false,
  });
  const [showPreview, setShowPreview] = useState(false);
  const [templateVariant, setTemplateVariant] =
    useState<InvoiceTemplateVariant>("classic");
  const [printFriendly, setPrintFriendly] = useState(true);
  const [logoPosition, setLogoPosition] = useState<InvoiceLogoPosition>("left");

  const previewConfig = useMemo<AppConfigData | undefined>(() => {
    if (!configQuery.data) return undefined;

    return {
      ...configQuery.data,
      app_name: form.app_name,
      tva_number: form.tva_number,
      email: form.email,
      phone_number: form.phone_number,
      adresse: form.adresse,
      is_under_maintenance: form.is_under_maintenance,
    };
  }, [configQuery.data, form]);

  useEffect(() => {
    if (!configQuery.data) return;

    setForm({
      app_name: configQuery.data.app_name ?? "",
      tva_number: configQuery.data.tva_number ?? "",
      email: configQuery.data.email ?? "",
      phone_number: configQuery.data.phone_number ?? "",
      adresse: configQuery.data.adresse ?? "",
      is_under_maintenance: Boolean(configQuery.data.is_under_maintenance),
    });
  }, [configQuery.data]);

  const saveConfig = () => {
    updateConfig.mutate({
      app_name: form.app_name,
      tva_number: form.tva_number,
      email: form.email,
      phone_number: form.phone_number,
      adresse: form.adresse,
      is_under_maintenance: form.is_under_maintenance,
    });
  };

  return (
    <div className="min-h-full bg-[#f4f8fb] p-4 md:p-6 space-y-4">
      <PageHeader
        icon={<Building2 size={18} />}
        title="Company Configuration"
        description="Default company info used when invoice fields are missing"
      />

      <Card className="border-[#d4e4ea]">
        <CardHeader>
          <CardTitle>Company Defaults</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="app_name">Company Name</Label>
              <Input
                id="app_name"
                value={form.app_name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, app_name: event.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tva_number">TVA Number</Label>
              <Input
                id="tva_number"
                value={form.tva_number}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    tva_number: event.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={form.email}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, email: event.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="phone_number">Phone Number</Label>
              <Input
                id="phone_number"
                value={form.phone_number}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    phone_number: event.target.value,
                  }))
                }
              />
            </div>

            <div className="md:col-span-2 space-y-1.5">
              <Label htmlFor="adresse">Address</Label>
              <Input
                id="adresse"
                value={form.adresse}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, adresse: event.target.value }))
                }
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3 flex-wrap">
            <p className="text-sm text-slate-600">
              Maintenance mode is currently
              <span className="font-semibold text-slate-900">
                {" "}
                {form.is_under_maintenance ? "enabled" : "disabled"}
              </span>
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  is_under_maintenance: !prev.is_under_maintenance,
                }))
              }
            >
              Toggle maintenance
            </Button>
          </div>

          <div className="flex justify-end">
            <Button
              className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
              disabled={updateConfig.isPending}
              onClick={saveConfig}
            >
              <Save size={14} /> Save defaults
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#d4e4ea]">
        <CardHeader>
          <CardTitle>Company Logo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {configQuery.data?.logo_url ? (
            <img
              src={configQuery.data.logo_url}
              alt="Company logo"
              className="h-24 w-auto rounded border border-slate-200 bg-white p-2"
            />
          ) : (
            <div className="h-24 rounded border border-dashed border-slate-300 bg-slate-50 grid place-items-center text-sm text-slate-500">
              No logo uploaded
            </div>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <label className="inline-flex items-center gap-2">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  uploadLogo.mutate(file);
                  event.currentTarget.value = "";
                }}
              />
              <span className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm cursor-pointer hover:bg-slate-50">
                <Upload size={14} /> Upload logo
              </span>
            </label>

            <Button
              variant="outline"
              className="text-rose-700"
              disabled={!configQuery.data?.logo_url || deleteLogo.isPending}
              onClick={() => deleteLogo.mutate()}
            >
              <Trash2 size={14} /> Delete logo
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[#d4e4ea]">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Template Preview</CardTitle>
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white p-1">
              {(
                ["classic", "minimal", "modern"] as InvoiceTemplateVariant[]
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTemplateVariant(option)}
                  className={`rounded px-2 py-1 text-xs font-semibold transition ${
                    templateVariant === option
                      ? "bg-slate-800 text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white p-1">
              {(["left", "center", "right"] as InvoiceLogoPosition[]).map(
                (position) => (
                  <button
                    key={position}
                    type="button"
                    onClick={() => setLogoPosition(position)}
                    className={`rounded px-2 py-1 text-xs font-semibold transition ${
                      logoPosition === position
                        ? "bg-slate-800 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    logo {position}
                  </button>
                ),
              )}
            </div>

            <Button
              variant={printFriendly ? "default" : "outline"}
              size="sm"
              className={
                printFriendly
                  ? "bg-slate-800 hover:bg-slate-900 text-white"
                  : undefined
              }
              onClick={() => setPrintFriendly((prev) => !prev)}
            >
              {printFriendly ? "B/W: ON" : "B/W: OFF"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              {showPreview ? "Hide Preview" : "Show Preview"}
            </Button>
          </div>
        </CardHeader>
        {showPreview && (
          <CardContent>
            <InvoiceTemplate
              data={PREVIEW_INVOICE_DATA}
              appConfig={previewConfig}
              useConfigDefaults
              variant={templateVariant}
              printFriendly={printFriendly}
              logoPosition={logoPosition}
            />
          </CardContent>
        )}
      </Card>
    </div>
  );
}
