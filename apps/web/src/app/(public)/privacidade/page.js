import { PrivacyPolicyView } from "@/features/legal/components/PrivacyPolicyView";

export const metadata = {
  title: "Política de Privacidade",
  description:
    "Como o Servus coleta, utiliza e protege seus dados, incluindo a integração opcional com o Google Agenda.",
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicyView />;
}
