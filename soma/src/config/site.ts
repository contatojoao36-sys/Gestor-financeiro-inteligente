/**
 * Configuração editável da SOMA — estética autoral.
 *
 * Preencha apenas com dados reais. Campos vazios ("" ou []) simplesmente
 * não aparecem no site: nada é inventado.
 *
 * WhatsApp: defina NEXT_PUBLIC_WHATSAPP_NUMBER (ver README / .env.example).
 */

export type ServiceGroup = {
  id: "facial" | "corporal";
  title: string;
  intro: string;
  items: string[];
};

export const site = {
  name: "SOMA",
  tagline: "estética autoral",
  description: "Estética autoral com atendimento individual: escuta, técnica e respeito à sua individualidade.",

  /** Nome da profissional responsável. Ex.: "Dra. Fulana de Tal" */
  professional: "",

  /** Somente números com DDI e DDD. Ex.: 5511999998888 (lido da variável de ambiente). */
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  whatsappMessage: "Olá! Gostaria de agendar uma avaliação na SOMA.",

  /** Telefone exibido por extenso. Ex.: "(11) 99999-8888" */
  phone: "",
  /** Ex.: ["Segunda a sexta, 9h às 19h", "Sábado, 9h às 13h"] */
  hours: [] as string[],
  /** Ex.: "Rua Exemplo, 123 — Bairro, Cidade/UF" */
  address: "",
  /** Ex.: "@soma.estetica" */
  instagram: "",
  email: "",

  /**
   * Serviços. ATENÇÃO: os itens abaixo são categorias genéricas de exemplo,
   * para compor a lista. Substitua pelos procedimentos realmente oferecidos.
   */
  services: [
    {
      id: "facial",
      title: "Facial",
      intro: "Cuidados para a pele do rosto, definidos depois da avaliação.",
      items: ["Limpeza de pele", "Hidratação profunda", "Peeling", "Revitalização facial"],
    },
    {
      id: "corporal",
      title: "Corporal",
      intro: "Protocolos para o corpo, pensados para a sua rotina.",
      items: ["Drenagem linfática", "Massagem modeladora", "Tratamento para firmeza", "Cuidados pós-procedimento"],
    },
  ] satisfies ServiceGroup[],
};

export function whatsappHref(): string | null {
  const digits = site.whatsappNumber.replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(site.whatsappMessage)}`;
}

/** Link de agendamento: WhatsApp quando configurado; senão, a seção de contato. */
export function bookingHref(): string {
  return whatsappHref() ?? "#contato";
}
