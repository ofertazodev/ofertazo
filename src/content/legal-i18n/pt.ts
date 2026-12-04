import type { LegalTexts } from "../legal";

/** Tripya's policies in Portuguese (translated from the Spanish original). */
export const legalPt: LegalTexts = {
  terminos: [
    { heading: "1. Quem somos", paragraphs: [
      "A Tripya é uma plataforma de viagens com sede em Tarija, Bolívia, que publica ofertas de hospedagens, escapadas e experiências no país.",
      "Para qualquer dúvida, reclamação ou solicitação, você pode nos escrever em {email} ou pelo WhatsApp a partir da página de Ajuda."
    ] },
    { heading: "2. O que a Tripya faz", paragraphs: [
      "A Tripya atua como intermediária entre os viajantes e os parceiros turísticos (hotéis, hospedagens, proprietários e empresas de turismo) que oferecem seus serviços na plataforma.",
      "A hospedagem ou a experiência é prestada pelo parceiro indicado em cada oferta, que é responsável por prestá-la tal como foi publicada. A Tripya gerencia a reserva, coordena o pagamento com o parceiro e acompanha você antes, durante e depois da viagem.",
      "Todo o conteúdo do site é publicado e revisado pela equipe da Tripya. Os parceiros não publicam diretamente."
    ] },
    { heading: "3. Uso do site", paragraphs: [
      "Ao usar a Tripya, você se compromete a fornecer informações verdadeiras e a não usar o site para fins fraudulentos ou ilegais, nem de forma que prejudique outros usuários ou parceiros.",
      "Podemos recusar ou cancelar solicitações de reserva que identifiquemos como fraudulentas ou abusivas."
    ] },
    { heading: "4. Preços e ofertas", paragraphs: [
      "Os preços são exibidos em bolivianos (Bs) e incluem o que está descrito em cada oferta. O \"preço habitual\" é o que o parceiro declara cobrar normalmente pelo mesmo serviço.",
      "As ofertas têm validade e vagas limitadas. Quando a validade termina ou as vagas se esgotam, a oferta deixa de estar disponível.",
      "O preço final da sua reserva é o exibido no resumo antes de enviá-la. Não são adicionadas taxas ocultas."
    ] },
    { heading: "5. Reservas e pagamentos", paragraphs: [
      "As reservas e os pagamentos são regidos pelas Condições de reserva, pela Política de cancelamento e pela Política de reembolsos, que fazem parte destes termos.",
      "Por enquanto, a Tripya não processa pagamentos com cartão. O pagamento é feito com um QR bancário que nosso agente de vendas envia pelo WhatsApp."
    ] },
    { heading: "6. Responsabilidade", paragraphs: [
      "A Tripya verifica seus parceiros antes de publicar suas ofertas, mas não é proprietária nem operadora das hospedagens ou experiências.",
      "Se o serviço não corresponder ao que foi publicado, a Tripya encaminhará a reclamação ao parceiro e buscará uma solução, que pode ser uma alternativa equivalente ou um reembolso conforme nossas políticas.",
      "A Tripya não se responsabiliza por perdas, danos ou atrasos causados por força maior, como fenômenos naturais, bloqueios de estradas, conflitos sociais ou decisões das autoridades."
    ] },
    { heading: "7. Reclamações", paragraphs: [
      "Se tiver um problema, escreva para {email} ou pelo WhatsApp com o seu número de reserva. Responderemos em até 48 horas e manteremos você informado em cada etapa.",
      "Se não ficar satisfeito com a solução, você pode recorrer aos órgãos de defesa do consumidor previstos na Lei boliviana nº 453."
    ] },
    { heading: "8. Alterações destes termos", paragraphs: ["Podemos atualizar estes termos. A versão vigente é sempre a publicada nesta página, com a data de atualização. As reservas confirmadas são regidas pelos termos vigentes no momento da reserva."] },
    { heading: "9. Lei aplicável", paragraphs: ["Estes termos são regidos pelas leis do Estado Plurinacional da Bolívia. Qualquer controvérsia será submetida aos tribunais da cidade de Tarija, sem prejuízo dos direitos que a lei concede aos consumidores."] }
  ],
  "condiciones-reserva": [
    { heading: "1. Solicitação de reserva", paragraphs: [
      "Ao enviar o formulário de reserva, você faz uma solicitação e recebe um número de reserva (por exemplo, TYA-7K3M2P) que identifica sua reserva em todas as comunicações.",
      "A solicitação não é uma reserva confirmada até que a Tripya confirme a disponibilidade com o parceiro e recebamos o seu pagamento."
    ] },
    { heading: "2. Preço", paragraphs: [
      "O preço final é calculado com base na oferta, nas datas, no número de pessoas e nos serviços adicionais escolhidos, e você o vê antes de enviar a reserva.",
      "O preço da oferta é respeitado enquanto a oferta estiver vigente e houver vagas."
    ] },
    { heading: "3. Pagamento", paragraphs: [
      "Ao enviar sua reserva, levamos você ao WhatsApp com nosso agente de vendas. O agente confirma a disponibilidade e envia o QR bancário da hospedagem ou empresa para você pagar pelo aplicativo do seu banco.",
      "Envie o comprovante de pagamento no mesmo chat. Depois de verificá-lo, sua reserva fica confirmada e avisamos você.",
      "Se o pagamento não for feito em até 24 horas após o recebimento do QR, ou antes se a oferta estiver prestes a esgotar, podemos liberar a vaga.",
      "A Tripya nunca pedirá os dados do seu cartão nem senhas bancárias pelo WhatsApp, por telefone ou por e-mail. Em caso de dúvida, escreva para {email}."
    ] },
    { heading: "4. Dados do viajante", paragraphs: ["Você deve informar dados de contato corretos. O parceiro pode solicitar um documento de identidade no check-in."] },
    { heading: "5. Alterações", paragraphs: ["Para alterar datas ou pessoas, escreva para nós com o seu número de reserva. As alterações dependem da disponibilidade e das condições de cada oferta, e podem implicar diferença de preço."] },
    { heading: "6. Durante a estadia", paragraphs: ["Se o que você encontrar não corresponder ao que foi publicado, avise-nos imediatamente pelo WhatsApp ou em {email}, com fotos se possível, para buscarmos uma solução com o parceiro."] }
  ],
  cancelacion: [
    { heading: "1. Política de cada oferta", paragraphs: ["Cada oferta mostra sua política de cancelamento antes de você reservar. Se a oferta indicar condições próprias, elas prevalecem sobre esta política geral."] },
    { heading: "2. Política geral", paragraphs: [
      "Salvo indicação diferente na oferta, aplica-se o seguinte:",
      "Cancelamento gratuito até 7 dias antes da data de chegada: reembolso de 100% do valor pago.",
      "Entre 7 dias e 48 horas antes da chegada: reembolso de 50% do valor pago.",
      "Menos de 48 horas antes da chegada ou não comparecimento: sem reembolso.",
      "Algumas ofertas especiais podem ser não reembolsáveis; nesse caso, isso é indicado claramente na oferta antes de reservar."
    ] },
    { heading: "3. Como cancelar", paragraphs: ["Escreva para nós pelo WhatsApp ou em {email} com o seu número de reserva. A data de cancelamento é a data em que recebemos sua mensagem, e confirmamos o cancelamento por escrito."] },
    { heading: "4. Cancelamento pelo parceiro ou pela Tripya", paragraphs: ["Se o parceiro não puder prestar o serviço, ou se tivermos de cancelar por força maior, ofereceremos uma alternativa equivalente ou o reembolso total do valor pago, à sua escolha."] }
  ],
  reembolsos: [
    { heading: "1. Quando há reembolso", paragraphs: ["Quando você cancela dentro dos prazos da política aplicável, quando o parceiro ou a Tripya cancelam a reserva, ou quando o serviço prestado é substancialmente diferente do publicado."] },
    { heading: "2. Como é feito", paragraphs: [
      "Para processar o reembolso, pediremos os dados de uma conta bancária em seu nome (ou o QR de recebimento do seu banco).",
      "O reembolso é feito por transferência bancária em no máximo 10 dias úteis a partir da aprovação.",
      "Avisamos pelo WhatsApp ou por e-mail quando o reembolso for realizado, com o seu número de reserva e o valor."
    ] },
    { heading: "3. Reclamações por diferenças", paragraphs: ["Para avaliar uma reclamação por diferenças entre o publicado e o encontrado, envie fotos e uma descrição durante a estadia ou em até 48 horas após o check-out, para {email} ou pelo WhatsApp."] },
    { heading: "4. Dúvidas", paragraphs: ["Se tiver dúvidas sobre um reembolso, escreva para {email} com o seu número de reserva."] }
  ],
  privacidad: [
    { heading: "1. Responsável", paragraphs: ["A Tripya, com sede em Tarija, Bolívia, é responsável pelo tratamento dos seus dados pessoais. Você pode nos contatar sobre privacidade em {email}."] },
    { heading: "2. Que dados coletamos", paragraphs: [
      "Dados que você nos fornece: nome, e-mail, telefone ou WhatsApp, datas da viagem, número de pessoas e comentários sobre sua reserva.",
      "Dados de parceiros: dados da hospedagem ou empresa, dados de contato e fotos que nos enviam para publicar suas ofertas.",
      "Estatísticas próprias: contamos visitas e cliques (página, oferta, origem da visita, tipo de dispositivo e país) sem cookies e sem guardar seu endereço IP. Usamos um código temporário que muda todos os dias e não permite identificar você.",
      "Análise de terceiros: somente se você aceitar os cookies, dados de navegação agregados por meio do Google Analytics.",
      "Não coletamos nem armazenamos dados de cartões bancários."
    ] },
    { heading: "3. Para que os usamos", paragraphs: [
      "Gerenciar sua reserva e entrar em contato com você sobre ela.",
      "Compartilhar com o parceiro os dados necessários para prestar o serviço (nome, datas e número de pessoas).",
      "Atender dúvidas, reclamações e reembolsos.",
      "Melhorar o site com estatísticas agregadas.",
      "Enviar ofertas somente se você nos der seu consentimento expresso."
    ] },
    { heading: "4. Com quem os compartilhamos", paragraphs: ["Somente com o parceiro da sua reserva e com os provedores de tecnologia que nos ajudam a operar o site (hospedagem web e banco de dados). Não vendemos nem alugamos seus dados."] },
    { heading: "5. Como os protegemos", paragraphs: [
      "Seus dados são armazenados em um banco de dados na nuvem com criptografia e regras de acesso que impedem que um usuário veja os dados de outro. Somente pessoal autorizado da Tripya pode acessar as reservas.",
      "As senhas das contas são armazenadas criptografadas pelo serviço de autenticação; a Tripya não pode vê-las."
    ] },
    { heading: "6. Por quanto tempo", paragraphs: ["Guardamos os dados das reservas pelo tempo necessário para prestar o serviço e atender reclamações, e pelos prazos exigidos pelas normas contábeis e tributárias da Bolívia. Depois, nós os excluímos ou anonimizamos."] },
    { heading: "7. Seus direitos", paragraphs: ["Você pode solicitar o acesso, a correção ou a exclusão dos seus dados, e retirar seu consentimento para receber ofertas, escrevendo para {email}. Respondemos em até 15 dias úteis."] }
  ],
  cookies: [
    { heading: "1. O que usamos", paragraphs: [
      "Armazenamento técnico necessário: guardamos no seu navegador o idioma que você escolheu, sua escolha sobre cookies e o link pelo qual você chegou (por exemplo, um vídeo do TikTok) para associá-lo à sua reserva. Não é usado para publicidade.",
      "Estatísticas próprias: não usam cookies nem guardam seu endereço IP.",
      "Cookies de análise (Google Analytics): somente se você os aceitar. Permitem saber, de forma agregada, quantas pessoas visitam o site e quais ofertas veem."
    ] },
    { heading: "2. Alterar sua escolha", paragraphs: ["Você pode apagar os dados deste site no seu navegador; o aviso de cookies aparecerá de novo e você poderá escolher novamente."] },
    { heading: "3. Terceiros", paragraphs: ["O Google Analytics é um serviço da Google LLC. Não usamos pixels de publicidade. Se algum dia os usarmos, vamos listá-los aqui e pedir seu consentimento antes de ativá-los."] },
    { heading: "4. Contato", paragraphs: ["Se tiver dúvidas sobre cookies, escreva para {email}."] }
  ]
};
