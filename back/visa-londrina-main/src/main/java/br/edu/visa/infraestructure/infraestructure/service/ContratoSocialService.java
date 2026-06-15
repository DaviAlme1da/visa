package br.edu.visa.infraestructure.infraestructure.service;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDDocumentInformation;
import org.apache.pdfbox.text.PDFTextStripper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import org.apache.pdfbox.Loader;
import java.io.File;
import java.io.IOException;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ContratoSocialService {

    private static final Logger log = LoggerFactory.getLogger(ContratoSocialService.class);

    private static final List<String> CNAE_FARMA = List.of(
            "4771-7/01", "4771701", "47717", "2121-1/01", "2121101", "21211");

    private static final List<String> TERMOS_ATIVIDADE_FARMA = List.of(
            "farmácia de manipulação", "farmacia de manipulacao",
            "manipulação de medicamentos", "manipulacao de medicamentos",
            "manipulação farmacêutica", "manipulacao farmaceutica",
            "produtos farmacêuticos", "produtos farmaceuticos",
            "magistral", "manipulação magistral",
            "fórmulas magistrais", "formulas magistrais",
            "dispensação farmacêutica", "dispensacao farmaceutica",
            "farmácia", "farmacia");

    private static final List<String> TERMOS_INCOMPATIVEIS = List.of(
            "comércio de armas", "combustíveis", "transportadora",
            "construção civil", "serviços de limpeza", "restaurante", "alimentação");

    private static final List<Pattern> PADROES_DATA = List.of(
            Pattern.compile(
                    "(?:alterado|registrado|arquivado|aprovado|assinado)\\s+(?:em\\s+)?" +
                            "(\\d{1,2})\\s+de\\s+(\\w+)\\s+de\\s+(\\d{4})",
                    Pattern.CASE_INSENSITIVE),
            Pattern.compile(
                    "(?:alterac[aã]o|data|registro|arquivamento)[:\\s]+([0-9]{1,2}/[0-9]{1,2}/[0-9]{4})",
                    Pattern.CASE_INSENSITIVE),
            Pattern.compile(
                    "\\b(\\d{1,2})\\s+de\\s+(janeiro|fevereiro|março|marco|abril|maio|junho|" +
                            "julho|agosto|setembro|outubro|novembro|dezembro)\\s+de\\s+(\\d{4})\\b",
                    Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\b([0-9]{1,2})/([0-9]{1,2})/([0-9]{4})\\b"));

    public record ResultadoValidacao(
            boolean valido,
            boolean isUltimaVersao,
            boolean atividadeCompativel,
            String dataUltimaAlteracao,
            String atividadeEncontrada,
            String cnaeEncontrado,
            List<String> termosFarmaEncontrados,
            List<String> alertas,
            List<String> erros,
            String textoExtraido,
            MetadadosPdf metadados) {
    }

    public record MetadadosPdf(
            String titulo, String autor, String criador,
            String dataCriacao, String dataModificacao, int numeroPaginas) {
    }

    public ResultadoValidacao validarContratoSocial(File pdfFile) {
        log.info("Validando contrato social: {}", pdfFile.getName());

        List<String> alertas = new ArrayList<>();
        List<String> erros = new ArrayList<>();
        String textoExtraido = "";
        MetadadosPdf metadados = null;

        try (PDDocument document = Loader.loadPDF(pdfFile)) {

            metadados = extrairMetadados(document);

            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            textoExtraido = stripper.getText(document);

            if (textoExtraido == null || textoExtraido.trim().length() < 100) {
                erros.add("Texto insuficiente. O arquivo pode ser uma imagem escaneada — use OCR.");
                return new ResultadoValidacao(false, false, false,
                        null, null, null, List.of(), alertas, erros, textoExtraido, metadados);
            }

            String dataUltimaAlteracao = detectarUltimaAlteracao(textoExtraido, alertas);
            String atividadeEncontrada = extrairAtividade(textoExtraido);
            String cnaeEncontrado = extrairCnae(textoExtraido);
            List<String> termosFarma = detectarTermosFarmacia(textoExtraido);
            boolean atividadeCompativel = verificarCompatibilidade(textoExtraido, termosFarma, cnaeEncontrado, alertas,
                    erros);
            boolean isUltimaVersao = verificarUltimaVersao(textoExtraido, dataUltimaAlteracao, alertas);

            boolean valido = isUltimaVersao && atividadeCompativel && erros.isEmpty();

            return new ResultadoValidacao(valido, isUltimaVersao, atividadeCompativel,
                    dataUltimaAlteracao, atividadeEncontrada, cnaeEncontrado,
                    termosFarma, alertas, erros, textoExtraido, metadados);

        } catch (IOException e) {
            log.error("Erro ao processar PDF: {}", e.getMessage());
            erros.add("Erro ao abrir o PDF: " + e.getMessage());
            return new ResultadoValidacao(false, false, false,
                    null, null, null, List.of(), alertas, erros, textoExtraido, metadados);
        }
    }
    
    private MetadadosPdf extrairMetadados(PDDocument doc) {
        PDDocumentInformation info = doc.getDocumentInformation();
        return new MetadadosPdf(
                info.getTitle() != null ? info.getTitle() : "(sem título)",
                info.getAuthor() != null ? info.getAuthor() : "(sem autor)",
                info.getCreator() != null ? info.getCreator() : "(sem criador)",
                info.getCreationDate() != null ? info.getCreationDate().toInstant().toString().substring(0, 10)
                        : "(sem data)",
                info.getModificationDate() != null ? info.getModificationDate().toInstant().toString().substring(0, 10)
                        : "(sem data)",
                doc.getNumberOfPages());
    }

    private String detectarUltimaAlteracao(String texto, List<String> alertas) {
        String textoLower = texto.toLowerCase();
        List<LocalDate> datas = new ArrayList<>();

        for (Pattern p : PADROES_DATA) {
            Matcher m = p.matcher(textoLower);
            while (m.find()) {
                LocalDate data = parsarData(m);
                if (data != null)
                    datas.add(data);
            }
        }

        if (datas.isEmpty()) {
            alertas.add("Não foi possível identificar a data de última alteração contratual.");
            return null;
        }

        LocalDate maisRecente = datas.stream().max(LocalDate::compareTo).orElse(null);
        if (maisRecente == null)
            return null;

        if (maisRecente.isBefore(LocalDate.now().minusYears(5))) {
            alertas.add("⚠ A última alteração encontrada é de " + maisRecente +
                    " — verifique se esta é realmente a versão mais atual.");
        }

        return maisRecente.format(DateTimeFormatter.ofPattern("dd/MM/yyyy"));
    }

    private LocalDate parsarData(Matcher m) {
        Map<String, Integer> meses = Map.ofEntries(
                Map.entry("janeiro", 1), Map.entry("fevereiro", 2), Map.entry("março", 3),
                Map.entry("marco", 3), Map.entry("abril", 4), Map.entry("maio", 5),
                Map.entry("junho", 6), Map.entry("julho", 7), Map.entry("agosto", 8),
                Map.entry("setembro", 9), Map.entry("outubro", 10), Map.entry("novembro", 11),
                Map.entry("dezembro", 12));
        try {
            String g1 = m.group(1), g2 = m.group(2);
            String g3 = m.groupCount() >= 3 ? m.group(3) : null;
            if (g1.matches("\\d+") && g2.matches("\\d+") && g3 != null && g3.matches("\\d{4}")) {
                return LocalDate.of(Integer.parseInt(g3), Integer.parseInt(g2), Integer.parseInt(g1));
            }
            if (g2 != null && meses.containsKey(g2.toLowerCase()) && g3 != null) {
                return LocalDate.of(Integer.parseInt(g3), meses.get(g2.toLowerCase()), Integer.parseInt(g1));
            }
        } catch (DateTimeParseException | IllegalArgumentException ignored) {
        }
        return null;
    }

    private boolean verificarUltimaVersao(String texto, String dataAlteracao, List<String> alertas) {
        String tl = texto.toLowerCase();
        boolean temConsolidacao = tl.contains("consolidado") || tl.contains("versão consolidada")
                || tl.contains("ultima alteracao") || tl.contains("última alteração")
                || tl.contains("alteração contratual");

        Pattern p = Pattern.compile("(\\d+)[ªaº°]\\s+(?:alterac[aã]o|modific)", Pattern.CASE_INSENSITIVE);
        Matcher altM = p.matcher(tl);
        int maxAlt = 0;
        while (altM.find()) {
            try {
                maxAlt = Math.max(maxAlt, Integer.parseInt(altM.group(1)));
            } catch (NumberFormatException ignored) {
            }
        }
        if (maxAlt > 0) {
            alertas.add("ℹ Documento menciona " + maxAlt + "ª alteração — confirme que não há alterações posteriores.");
        }

        if (dataAlteracao == null && !temConsolidacao) {
            alertas.add("⚠ Não foi possível confirmar que este é o contrato na versão mais atual.");
            return false;
        }
        return true;
    }

    private boolean verificarCompatibilidade(String texto, List<String> termosFarma,
            String cnae, List<String> alertas, List<String> erros) {
        String tl = texto.toLowerCase();
        for (String inc : TERMOS_INCOMPATIVEIS) {
            if (tl.contains(inc.toLowerCase()))
                erros.add("✗ Atividade incompatível: \"" + inc + "\"");
        }
        if (cnae != null) {
            boolean cnaeOk = CNAE_FARMA.stream()
                    .anyMatch(c -> cnae.replaceAll("[^0-9/]", "").contains(c.replaceAll("[^0-9/]", "")));
            if (!cnaeOk)
                alertas.add("⚠ CNAE (" + cnae + ") não corresponde ao esperado para farmácia de manipulação.");
        } else {
            alertas.add("ℹ CNAE não identificado — verifique manualmente.");
        }
        if (termosFarma.isEmpty()) {
            erros.add("✗ Nenhum termo de farmácia de manipulação encontrado no objeto social.");
            return false;
        }
        return erros.isEmpty();
    }

    private List<String> detectarTermosFarmacia(String texto) {
        String tl = texto.toLowerCase();
        return TERMOS_ATIVIDADE_FARMA.stream().filter(t -> tl.contains(t.toLowerCase())).toList();
    }

    private String extrairAtividade(String texto) {
        Pattern p = Pattern.compile(
                "(?:objeto social|atividade principal|ramo de atividade|tem por objeto)[:\\s]+([^.\\n]{20,300})",
                Pattern.CASE_INSENSITIVE);
        Matcher m = p.matcher(texto);
        if (m.find())
            return m.group(1).trim().replaceAll("\\s+", " ");
        for (String linha : texto.split("\n")) {
            String l = linha.toLowerCase();
            if (l.contains("farmac") || l.contains("manipul") || l.contains("magistral"))
                return linha.trim();
        }
        return null;
    }

    private String extrairCnae(String texto) {
        Pattern p = Pattern.compile("CNAE[:\\s]+([0-9]{4}[-.]?[0-9]/[0-9]{2}|[0-9]{7})", Pattern.CASE_INSENSITIVE);
        Matcher m = p.matcher(texto);
        return m.find() ? m.group(1).trim() : null;
    }
}
