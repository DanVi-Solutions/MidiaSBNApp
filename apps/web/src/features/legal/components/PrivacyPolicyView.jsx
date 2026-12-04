import Image from "next/image";
import Link from "next/link";
import { ChevronLeftIcon, ShieldCheckIcon } from "@/components/ui/icons";
import styles from "./PrivacyPolicyView.module.css";

export function PrivacyPolicyView() {
  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <Link href="/" className={styles.brandLink} aria-label="Voltar ao início">
            <Image
              src="/brand/servusLogo-dark.svg"
              alt="Servus"
              width={539}
              height={120}
              className={`${styles.brandLogo} ${styles.brandLogoLight}`}
            />
            <Image
              src="/brand/servusLogo.svg"
              alt="Servus"
              width={539}
              height={120}
              className={`${styles.brandLogo} ${styles.brandLogoDark}`}
            />
          </Link>

          <Link href="/" className={styles.backLink}>
            <ChevronLeftIcon className={styles.backIcon} />
            <span>Voltar ao início</span>
          </Link>
        </div>
      </header>

      <main className={styles.main}>
        <article className={styles.article}>
          <header className={styles.hero}>
            <p className={styles.eyebrow}>TRANSPARÊNCIA E PROTEÇÃO DE DADOS</p>
            <h1 className={styles.title}>Política de Privacidade</h1>
            <p className={styles.subtitle}>
              Esta Política explica como o <strong>Servus</strong> coleta,
              armazena, utiliza e protege seus dados pessoais no funcionamento da
              plataforma e na integração opcional com o Google Agenda, em
              conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei nº
              13.709/2018).
            </p>
            <p className={styles.meta}>Última atualização: dezembro de 2026</p>
          </header>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>1. Sobre o Servus</h2>
            <p className={styles.paragraph}>
              O Servus é uma plataforma de gestão para equipes e ministérios da
              igreja, utilizada para organizar escalas de serviço, controlar
              disponibilidade semanal e ausências pontuais, gerenciar demandas,
              repertório de músicas e divulgar a agenda anual de eventos.
            </p>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>
              2. Dados coletados e para que são usados
            </h2>
            <ul className={styles.list}>
              <li>
                <strong>Identificação e acesso:</strong> nome completo, apelido
                de usuário (handle), papel/permissão no sistema, ministérios de
                participação e código de credencial (armazenado com hash
                criptográfico no banco de dados).
              </li>
              <li>
                <strong>Disponibilidade e ausências:</strong> dias da semana e
                períodos em que você pode servir, culto de domingo que costuma
                frequentar e datas/horários de indisponibilidade pontual. O
                campo opcional de <strong>motivo</strong> de ausência é visível
                apenas para você.
              </li>
              <li>
                <strong>Escalas e participação:</strong> escalas em que foi
                incluído(a), confirmações de presença, registros de check-in,
                pedidos de substituição e demandas atribuídas.
              </li>
              <li>
                <strong>Sessões e notificações no dispositivo:</strong>{" "}
                identificador de sessão autenticada (user-agent resumido e tokens
                de renovação em hash) e, caso você ative voluntariamente os
                avisos no dispositivo, a assinatura Web Push vinculada à sua
                sessão atual.
              </li>
            </ul>
          </section>

          <section className={`${styles.card} ${styles.calloutCard}`}>
            <span className={styles.calloutBadge}>
              <ShieldCheckIcon />
              Integração opcional com o Google Agenda
            </span>
            <h2 className={styles.sectionTitle}>
              3. Dados da Conta Google e Uso Limitado
            </h2>
            <p className={styles.paragraph}>
              A conexão com o Google Agenda é totalmente opcional e pode ser
              ativada ou desativada a qualquer momento em{" "}
              <strong>Meu perfil → Google Agenda</strong>.
            </p>
            <ul className={styles.list}>
              <li>
                <strong>Permissões (escopos) solicitadas:</strong> utilizamos{" "}
                <code className={styles.inlineCode}>
                  https://www.googleapis.com/auth/calendar.events
                </code>{" "}
                para criar, atualizar e remover na sua agenda principal apenas
                os eventos correspondentes às escalas do Servus, além de{" "}
                <code className={styles.inlineCode}>openid</code> e{" "}
                <code className={styles.inlineCode}>email</code> exclusivamente
                para exibir na tela de perfil qual conta Google está vinculada.
              </li>
              <li>
                <strong>Quando os eventos são sincronizados:</strong> quando a
                opção estiver ativada, o Servus cria o evento automaticamente no
                seu Google Agenda após você confirmar presença (ou se inscrever)
                em uma escala, e atualiza ou remove esse mesmo evento se a escala
                for alterada, cancelada, transferida ou recusada. O Servus não
                lê, analisa nem apaga eventos pessoais preexistentes da sua
                agenda.
              </li>
              <li>
                <strong>Google API Services User Data Policy:</strong> o uso e a
                transferência pelo Servus de informações recebidas das APIs do
                Google seguem integralmente a{" "}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.externalLink}
                >
                  Google API Services User Data Policy
                </a>
                , incluindo os requisitos de <strong>Uso Limitado</strong>{" "}
                (Limited Use). Não vendemos, não compartilhamos com terceiros,
                não exibimos anúncios e não utilizamos dados do Google para
                treinamento de modelos de inteligência artificial.
              </li>
              <li>
                <strong>Segurança e revogação:</strong> seus tokens OAuth do
                Google são armazenados criptografados com AES-256-GCM no banco
                de dados (com Row Level Security habilitada). Você pode pausar a
                sincronização ou desconectar sua conta em{" "}
                <strong>Meu perfil</strong> — o que revoga o acesso e remove os
                tokens salvos — ou revogar diretamente em{" "}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.externalLink}
                >
                  myaccount.google.com/permissions
                </a>
                .
              </li>
            </ul>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>
              4. Compartilhamento interno e serviços de terceiros
            </h2>
            <p className={styles.paragraph}>
              Seus dados de escala e disponibilidade são exibidos apenas aos
              membros e líderes autorizados dos ministérios dos quais você
              participa, respeitando a hierarquia de permissões da plataforma.
              Não comercializamos dados pessoais. Quando um responsável busca
              músicas ou letras no módulo de repertório, apenas o nome da música
              ou artista é consultado em catálogos públicos externos, sem envio de
              dados dos usuários.
            </p>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>
              5. Retenção e exclusão de dados
            </h2>
            <ul className={styles.list}>
              <li>
                <strong>Limpeza automática:</strong> notificações lidas, sessões
                expiradas, escalas passadas e demandas concluídas são removidas
                periodicamente de forma automática pela rotina do sistema.
              </li>
              <li>
                <strong>Exclusão da conta:</strong> você pode excluir sua conta
                a qualquer momento em <strong>Meu perfil → Excluir conta</strong>{" "}
                (exceto perfis administrativos de gestão global), removendo seu
                acesso individual, disponibilidades, notificações, inscrições
                push e vínculos do Google Agenda.
              </li>
            </ul>
          </section>

          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>
              6. Seus direitos e atualizações
            </h2>
            <p className={styles.paragraph}>
              Nos termos da LGPD, você pode consultar, corrigir ou solicitar a
              exclusão dos seus dados diretamente pela plataforma (em{" "}
              <strong>Meu perfil</strong> e <strong>Disponibilidade</strong>) ou
              junto à administração da sua igreja/ministério. Esta Política pode
              ser atualizada para refletir melhorias no Servus, mantendo sempre
              a data de revisão indicada no topo desta página.
            </p>
          </section>
        </article>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <p>© 2026 Servus</p>
          <p>Política de Privacidade</p>
        </div>
      </footer>
    </div>
  );
}
