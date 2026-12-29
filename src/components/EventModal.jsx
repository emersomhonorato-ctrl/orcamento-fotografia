import { PHOTOGRAPHER_OPTIONS, busyOnDate } from "@/lib/team";
import SpecialDiscountEditor from "@/components/SpecialDiscountEditor";
import { specialDiscountValue } from "@/lib/specialDiscount";
import { MONTHLY_THEME_IDEAS, monthKeyLabel, sessionMonthOptions } from "@/lib/sessions";
import { Save, X } from "lucide-react";
import BudgetItemsEditor from "@/components/BudgetItemsEditor";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils/formatters";
import { formatPhoneLoose } from "@/lib/phone";
import PhoneHint from "@/components/PhoneHint";
import ClientPicker from "@/components/ClientPicker";
import ServicePicker from "@/components/ServicePicker";

export default function EventModal({
  open,
  onOpenChange,
  form,
  setForm,
  clients,
  matchedClient,
  services,
  currentStatusOptions,
  paymentOptions,
  formItemsTotal,
  displayFormTotal,
  onApplyClient,
  onApplyService,
  onChoosePackage,
  onUpdatePackage,
  onAddEmptyItem,
  onAddServiceItem,
  onUpdateItem,
  onRemoveItem,
  onDuplicateItem,
  onSave,
  onCancel,
  allEvents = [],
}) {
  const busy = form.recordType === "orcamento" ? { emerson: [], isabel: [] } : busyOnDate(allEvents, form.eventDate, form.id);
  const describe = (list) => list.map((event) => [event.startTime, event.clientName, event.eventType].filter(Boolean).join(" ")).join("; ");
  const wantsEmerson = form.photographer === "emerson" || form.photographer === "ambos";
  const wantsIsabel = form.photographer === "isabel" || form.photographer === "ambos";
  const conflicts = [
    wantsEmerson && busy.emerson.length ? `Emerson já tem trabalho nesse dia: ${describe(busy.emerson)}.` : "",
    wantsIsabel && busy.isabel.length ? `Isabel já tem trabalho nesse dia: ${describe(busy.isabel)}.` : "",
  ].filter(Boolean);
  const dayFull = busy.emerson.length > 0 && busy.isabel.length > 0;
  const title = form.sessionKind
    ? form.id
      ? "Editar sessão"
      : "Agendar sessão"
    : form.id
    ? form.recordType === "orcamento"
      ? "Editar orçamento"
      : "Editar agendamento"
    : form.recordType === "orcamento"
      ? "Novo orçamento"
      : "Novo agendamento";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[28px] sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">{title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2 md:grid-cols-2">
          {form.sessionKind ? (
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 md:col-span-2">
              <p className="text-sm text-stone-600">
                {form.sessionKind === "mensal" ? "Sessão do acompanhamento mensal" : "Sessão incluída no contrato"} de <strong className="text-stone-900">{form.clientName || "cliente"}</strong>. Escolha a data e o horário abaixo.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Nome da sessão</Label>
                  <Input value={form.eventType || ""} onChange={(event) => setForm((current) => ({ ...current, eventType: event.target.value }))} className="rounded-2xl bg-white" />
                </div>
                <div className="space-y-1.5">
                  <Label>{form.sessionKind === "mensal" ? "Tema da sessão" : "Tema ou ideia (opcional)"}</Label>
                  <Input
                    list="session-theme-ideas"
                    value={form.sessionTheme || ""}
                    onChange={(event) => setForm((current) => ({ ...current, sessionTheme: event.target.value }))}
                    placeholder={form.sessionKind === "mensal" ? "Ex.: Halloween, Natal, Primeiro banho…" : form.sessionKind === "book-15" ? "Ex.: Pôr do sol na praia" : "Ex.: Campo de girassóis"}
                    className="rounded-2xl bg-white"
                  />
                  {form.sessionKind === "mensal" ? (
                    <datalist id="session-theme-ideas">
                      {MONTHLY_THEME_IDEAS.map((idea) => <option key={idea} value={idea} />)}
                    </datalist>
                  ) : null}
                </div>
                {form.sessionKind === "mensal" ? (
                  <div className="space-y-1.5 md:col-span-2">
                    <Label htmlFor="session-month">Mês de referência</Label>
                    <select
                      id="session-month"
                      className="h-10 w-full rounded-2xl border border-stone-200 bg-white px-3 text-sm md:w-72"
                      value={form.sessionMonth || ""}
                      onChange={(event) => setForm((current) => ({ ...current, sessionMonth: event.target.value }))}
                    >
                      <option value="">O mês da data da sessão</option>
                      {[...new Set([...sessionMonthOptions(form.eventDate), form.sessionMonth].filter(Boolean))].sort().map((key) => (
                        <option key={key} value={key}>{monthKeyLabel(key)}</option>
                      ))}
                    </select>
                    <p className="text-xs text-stone-500">Use quando a sessão de um mês foi feita em outro (ex.: a de outubro feita em 01/11). O link do cliente libera o mês certo.</p>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          <div className={`space-y-2 md:col-span-2 ${form.sessionKind ? "hidden" : ""}`}>
            <Label>Tipo de registro</Label>
            <Select value={form.recordType} onValueChange={(value) => setForm((current) => ({ ...current, recordType: value }))}>
              <SelectTrigger className="rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="evento">Agendamento</SelectItem>
                <SelectItem value="orcamento">Orçamento</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Cliente cadastrado</Label>
            <ClientPicker clients={clients} value={form.clientId || ""} onChange={onApplyClient} />
            {matchedClient ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="border-emerald-200 bg-white text-emerald-700 hover:bg-white">Cliente reconhecido</Badge>
                  <span className="font-medium">{matchedClient.name}</span>
                </div>
                <p className="mt-1 text-xs leading-5 text-emerald-700">
                  O sistema encontrou um cadastro compatível por e-mail, telefone ou WhatsApp e vai vinculá-lo ao salvar.
                </p>
              </div>
            ) : null}
          </div>
          <div className={`space-y-2 ${form.sessionKind ? "hidden" : ""}`}>
            <Label>Tipo de trabalho</Label>
            <ServicePicker services={services} byName value={form.eventType || ""} onChange={onApplyService} placeholder="Buscar tipo de trabalho" />
          </div>

          <div className="space-y-2 md:col-span-2">
            <Label>Nome do cliente</Label>
            <Input
              value={form.clientName}
              onChange={(event) => setForm((current) => ({ ...current, clientName: event.target.value }))}
              className="rounded-2xl"
            />
            {!form.clientId && matchedClient ? (
              <p className="text-xs text-slate-500">
                Esse preenchimento corresponde ao cliente já cadastrado: <strong>{matchedClient.name}</strong>.
              </p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label>CPF</Label>
            <Input
              value={form.clientCpf}
              onChange={(event) => setForm((current) => ({ ...current, clientCpf: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>E-mail</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Telefone</Label>
            <Input
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: formatPhoneLoose(event.target.value) }))}
              inputMode="tel"
              className="rounded-2xl"
            />
            <PhoneHint value={form.phone} />
          </div>
          <div className="space-y-2">
            <Label>WhatsApp</Label>
            <Input
              value={form.whatsapp}
              onChange={(event) => setForm((current) => ({ ...current, whatsapp: formatPhoneLoose(event.target.value) }))}
              inputMode="tel"
              className="rounded-2xl"
            />
            <PhoneHint value={form.whatsapp} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Endereço</Label>
            <Input
              value={form.clientAddress}
              onChange={(event) => setForm((current) => ({ ...current, clientAddress: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          {form.recordType === "orcamento" ? (
            <>
              <div className="space-y-2 md:col-span-2">
                <Label>Data prevista</Label>
                <Input
                  type="date"
                  value={form.eventDate}
                  onChange={(event) => setForm((current) => ({ ...current, eventDate: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label>Local</Label>
                <Input
                  value={form.location}
                  onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Data</Label>
                <Input
                  type="date"
                  value={form.eventDate}
                  onChange={(event) => setForm((current) => ({ ...current, eventDate: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
              <div className="space-y-2">
                <Label>Hora inicial</Label>
                <Input
                  type="time"
                  value={form.startTime}
                  onChange={(event) => setForm((current) => ({ ...current, startTime: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
              <div className="space-y-2">
                <Label>Hora final</Label>
                <Input
                  type="time"
                  value={form.endTime}
                  onChange={(event) => setForm((current) => ({ ...current, endTime: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
              <div className="space-y-2">
                <Label>Quem vai fotografar</Label>
                <div className="flex gap-1 rounded-2xl border border-stone-200 bg-white p-1" role="radiogroup" aria-label="Quem vai fotografar">
                  {PHOTOGRAPHER_OPTIONS.map((option) => {
                    const active = form.photographer === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setForm((current) => ({ ...current, photographer: active ? "" : option.value }))}
                        className={`h-8 flex-1 rounded-xl text-sm font-medium transition-colors ${active ? "studio-primary text-white" : "text-stone-600 hover:bg-stone-100"}`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {!form.photographer && (busy.emerson.length || busy.isabel.length) ? (
                  <p className="text-xs text-stone-500">
                    {dayFull ? "Os dois já têm trabalho nesse dia." : busy.emerson.length ? "Emerson já tem trabalho nesse dia — Isabel está livre." : "Isabel já tem trabalho nesse dia — Emerson está livre."}
                  </p>
                ) : null}
              </div>
              {conflicts.length || (dayFull && !form.photographer) ? (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 md:col-span-2">
                  <p className="font-semibold">⚠️ Atenção: conflito na agenda</p>
                  {conflicts.map((line) => <p key={line} className="mt-0.5">{line}</p>)}
                  {dayFull ? <p className="mt-0.5">Com Emerson e Isabel ocupados, esse dia fica bloqueado nas agendas públicas (ensaios temáticos).</p> : null}
                </div>
              ) : null}
              <div className="space-y-2 md:col-span-2">
                <Label>Local</Label>
                <Input
                  value={form.location}
                  onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                  className="rounded-2xl"
                />
              </div>
            </>
          )}
          <div className="space-y-2">
            <Label>Pacote</Label>
            <Input
              value={form.packageName}
              onChange={(event) => setForm((current) => ({ ...current, packageName: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Fotos entregues online</Label>
            <Input
              type="number"
              min="0"
              value={form.onlinePhotosCount}
              onChange={(event) => setForm((current) => ({ ...current, onlinePhotosCount: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Fotos reveladas</Label>
            <Input
              type="number"
              min="0"
              value={form.editedPhotosCount}
              onChange={(event) => setForm((current) => ({ ...current, editedPhotosCount: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Tamanho da foto</Label>
            <Input
              value={form.photoSize}
              onChange={(event) => setForm((current) => ({ ...current, photoSize: event.target.value }))}
              className="rounded-2xl"
              placeholder="Ex.: 10x15, 15x21"
            />
          </div>
          <div className="space-y-2">
            <Label>Valor total</Label>
            <Input
              type="number"
              value={displayFormTotal}
              onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))}
              className="rounded-2xl"
              disabled={formItemsTotal > 0}
            />
          </div>
          <div className="space-y-2">
            <Label>Valor pago</Label>
            <Input
              type="number"
              value={form.amountPaid}
              onChange={(event) => setForm((current) => ({ ...current, amountPaid: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>{form.recordType === "orcamento" ? "Status do orçamento" : "Status do evento"}</Label>
            <Select value={form.status} onValueChange={(value) => setForm((current) => ({ ...current, status: value }))}>
              <SelectTrigger className="rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {currentStatusOptions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Status do pagamento</Label>
            <Select value={form.paymentStatus} onValueChange={(value) => setForm((current) => ({ ...current, paymentStatus: value }))}>
              <SelectTrigger className="rounded-2xl">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {paymentOptions.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.recordType === "orcamento" ? (
            <div className="space-y-2">
              <Label>Validade do orçamento (dias)</Label>
              <Input
                type="number"
                min="1"
                value={form.budgetValidityDays || ""}
                onChange={(event) => setForm((current) => ({ ...current, budgetValidityDays: event.target.value }))}
                className="rounded-2xl"
              />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label>Prazo recomendado (dias)</Label>
            <Input
              type="number"
              min="1"
              value={form.recommendedDeliveryDays || ""}
              onChange={(event) => setForm((current) => ({ ...current, recommendedDeliveryDays: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Data do recebimento</Label>
            <Input
              type="date"
              value={form.receiptDate}
              onChange={(event) => setForm((current) => ({ ...current, receiptDate: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2">
            <Label>Método de recebimento</Label>
            <Input
              value={form.receiptMethod || ""}
              onChange={(event) => setForm((current) => ({ ...current, receiptMethod: event.target.value }))}
              className="rounded-2xl"
              placeholder="Ex.: Pix, cartão, dinheiro"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Referência do recibo</Label>
            <Input
              value={form.receiptReference}
              onChange={(event) => setForm((current) => ({ ...current, receiptReference: event.target.value }))}
              className="rounded-2xl"
              placeholder="Ex.: Entrada referente ao ensaio"
            />
          </div>
          {Array.isArray(form.packageOptions) && form.packageOptions.filter((item) => item.name && Number(item.price) > 0).length >= 2 ? (
            <div className="space-y-2 md:col-span-2">
              <Label>Pacotes da proposta</Label>
              <p className="text-xs text-slate-500">A proposta mostra os pacotes e o cliente escolhe no link de aprovação. O marcado aqui é o valor atual do orçamento.</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {form.packageOptions.map((pkg, index) => (
                  <div key={index} className={`space-y-1.5 rounded-2xl border p-3 ${form.chosenPackage === index ? "border-slate-900 bg-slate-50" : "border-slate-200"}`}>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input type="radio" name="pacote-orcamento" checked={form.chosenPackage === index} onChange={() => onChoosePackage?.(index)} />
                      {pkg.name}
                      {pkg.highlight ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">mais escolhido</span> : null}
                    </label>
                    <Input type="number" min="0" value={pkg.price} onChange={(event) => onUpdatePackage?.(index, { price: Number(event.target.value || 0) })} className="h-9 rounded-xl" aria-label={`Valor do pacote ${pkg.name}`} />
                    <Textarea rows={3} value={pkg.items} onChange={(event) => onUpdatePackage?.(index, { items: event.target.value })} className="rounded-xl text-xs" aria-label={`O que inclui o pacote ${pkg.name}`} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="space-y-2 md:col-span-2">
            <Label>Descrição do orçamento</Label>
            <Textarea
              rows={4}
              value={form.budgetDescription}
              onChange={(event) => setForm((current) => ({ ...current, budgetDescription: event.target.value }))}
              className="rounded-2xl"
            />
            {form.onlinePhotosCount || form.editedPhotosCount || form.photoSize ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                <p className="font-medium text-slate-800">Entregas previstas</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                  {form.onlinePhotosCount ? <span>Fotos entregues online: {form.onlinePhotosCount}</span> : null}
                  {form.editedPhotosCount ? <span>Fotos reveladas: {form.editedPhotosCount}</span> : null}
                  {form.photoSize ? <span>Tamanho das fotos: {form.photoSize}</span> : null}
                </div>
              </div>
            ) : null}
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Observações</Label>
            <Textarea
              rows={5}
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className="rounded-2xl"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>Observações do contrato</Label>
            <Textarea
              rows={4}
              value={form.contractNotes || ""}
              onChange={(event) => setForm((current) => ({ ...current, contractNotes: event.target.value }))}
              className="rounded-2xl"
              placeholder="Esse texto aparece como observação comercial/jurídica no contrato."
            />
          </div>
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center justify-between">
              <Label className="text-base">Itens do orçamento</Label>
              <Badge variant="outline" className="rounded-full">
                {form.specialDiscount && specialDiscountValue(form.items || [], form.specialDiscount).discount > 0
                  ? `${formatCurrency(specialDiscountValue(form.items || [], form.specialDiscount).final)} com desconto`
                  : formatCurrency(displayFormTotal)}
              </Badge>
            </div>
            {Number(form.referralDiscountPercent || 0) > 0 ? (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                <span className="flex-1">
                  🎁 <strong>Cliente indicado{form.referredByName ? ` por ${form.referredByName}` : ""}</strong>: o desconto de {form.referralDiscountPercent}% entra sozinho como item ao salvar (e é recalculado se você mudar os valores).
                </span>
                <button
                  type="button"
                  className="text-xs font-semibold text-emerald-800 underline"
                  onClick={() =>
                    setForm((current) => ({
                      ...current,
                      referralDiscountPercent: 0,
                      items: (current.items || []).filter((item) => !(item.type === "Desconto" && /^Desconto de indicação/i.test(String(item.name || "")))),
                    }))
                  }
                >
                  Tirar desconto
                </button>
              </div>
            ) : null}
            <BudgetItemsEditor
              items={form.items || []}
              services={services}
              onAddEmptyItem={onAddEmptyItem}
              onAddServiceItem={onAddServiceItem}
              onUpdateItem={onUpdateItem}
              onRemoveItem={onRemoveItem}
              onDuplicateItem={onDuplicateItem}
            />
            {form.recordType === "orcamento" || form.specialDiscount ? <SpecialDiscountEditor form={form} setForm={setForm} /> : null}
          </div>
        </div>
        <DialogFooter className="sticky bottom-0 -mx-6 flex flex-col gap-2 border-t bg-white px-6 pt-4 pb-2 sm:flex-row sm:justify-between">
          <Button variant="outline" onClick={onCancel} className="rounded-2xl">
            <X className="mr-2 h-4 w-4" />
            Cancelar
          </Button>
          <Button onClick={onSave} className="rounded-2xl">
            <Save className="mr-2 h-4 w-4" />
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
