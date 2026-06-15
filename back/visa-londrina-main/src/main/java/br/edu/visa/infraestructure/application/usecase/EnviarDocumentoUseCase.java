package br.edu.visa.infraestructure.application.usecase;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import br.edu.visa.infraestructure.domain.entity.Documento;
import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.domain.entity.TipoDocumento;
import br.edu.visa.infraestructure.domain.repository.DocumentoRepository;
import br.edu.visa.infraestructure.domain.repository.ProcessoRepository;
import br.edu.visa.infraestructure.infraestructure.service.ContratoSocialService;

@Service
public class EnviarDocumentoUseCase {

    private final ProcessoRepository   processoRepository;
    private final DocumentoRepository  documentoRepository;
    private final ContratoSocialService contratoSocialService;

    public EnviarDocumentoUseCase(ProcessoRepository processoRepository,
                                   DocumentoRepository documentoRepository,
                                   ContratoSocialService contratoSocialService) {
        this.processoRepository   = processoRepository;
        this.documentoRepository  = documentoRepository;
        this.contratoSocialService = contratoSocialService;
    }

    public Documento executar(Long processoId, TipoDocumento tipo, MultipartFile arquivo) throws IOException {
        Processo processo = processoRepository.buscarPorId(processoId)
            .orElseThrow(() -> new IllegalArgumentException("Processo não encontrado: " + processoId));

        Documento documento = new Documento(tipo, arquivo.getOriginalFilename());

        if (tipo == TipoDocumento.CONTRATO_SOCIAL) {
            validarContratoSocial(arquivo, documento);
        } else {
            documento.aprovar(); 
        }

        Documento salvo = documentoRepository.salvar(documento, processoId);

        processo.adicionarDocumento(salvo);
        processoRepository.salvar(processo);

        return salvo;
    }

    private void validarContratoSocial(MultipartFile arquivo, Documento documento) throws IOException {
        Path temp = Files.createTempFile("contrato_", ".pdf");
        Files.copy(arquivo.getInputStream(), temp, StandardCopyOption.REPLACE_EXISTING);
        File pdfFile = temp.toFile();

        try {
            ContratoSocialService.ResultadoValidacao resultado =
                contratoSocialService.validarContratoSocial(pdfFile);

            if (resultado.valido()) {
                documento.aprovar();
            } else if (!resultado.alertas().isEmpty() && resultado.erros().isEmpty()) {
                String alertas = String.join(" | ", resultado.alertas());
                documento.marcarComAlerta(alertas);
            } else {
                String erros = String.join(" | ", resultado.erros());
                documento.reprovar(erros);
            }
        } finally {
            Files.deleteIfExists(temp);
        }
    }
}
