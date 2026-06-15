package br.edu.visa.infraestructure.infraestructure.web.controllers;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import br.edu.visa.infraestructure.application.dto.Dtos;
import br.edu.visa.infraestructure.application.usecase.EnviarDocumentoUseCase;
import br.edu.visa.infraestructure.domain.entity.Documento;
import br.edu.visa.infraestructure.domain.entity.TipoDocumento;
import br.edu.visa.infraestructure.domain.repository.DocumentoRepository;
import br.edu.visa.infraestructure.infraestructure.service.ContratoSocialService;
import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class DocumentoController {

    private final EnviarDocumentoUseCase enviarDocumento;
    private final DocumentoRepository documentoRepository;
    private final ContratoSocialService contratoSocialService;

    @PostMapping("/api/processos/{processoId}/documentos")
    public ResponseEntity<?> enviar(
            @PathVariable Long processoId,
            @RequestParam("tipo") String tipo,
            @RequestParam("arquivo") MultipartFile arquivo) {
        try {
            TipoDocumento tipoDocumento = TipoDocumento.valueOf(tipo.toUpperCase());
            Documento doc = enviarDocumento.executar(processoId, tipoDocumento, arquivo);
            return ResponseEntity.ok(Dtos.DocumentoResponse.de(doc));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new Dtos.ErroResponse(e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body(new Dtos.ErroResponse("Erro ao processar arquivo: " + e.getMessage()));
        }
    }

    @GetMapping("/api/processos/{processoId}/documentos")
    public ResponseEntity<List<Dtos.DocumentoResponse>> listar(@PathVariable Long processoId) {
        List<Dtos.DocumentoResponse> lista = documentoRepository.listarPorProcesso(processoId).stream()
                .map(Dtos.DocumentoResponse::de)
                .toList();
        return ResponseEntity.ok(lista);
    }

    @PostMapping("/api/contrato-social/validar")
    public ResponseEntity<?> validarContrato(@RequestParam("arquivo") MultipartFile arquivo) {
        if (arquivo.isEmpty()) {
            return ResponseEntity.badRequest().body(new Dtos.ErroResponse("Arquivo vazio"));
        }
        if (!arquivo.getOriginalFilename().toLowerCase().endsWith(".pdf")) {
            return ResponseEntity.badRequest().body(new Dtos.ErroResponse("Apenas PDF é aceito"));
        }
        if (arquivo.getSize() > 20 * 1024 * 1024) {
            return ResponseEntity.badRequest().body(new Dtos.ErroResponse("Arquivo maior que 20MB"));
        }
        try {
            Path temp = Files.createTempFile("contrato_", ".pdf");
            Files.copy(arquivo.getInputStream(), temp, StandardCopyOption.REPLACE_EXISTING);
            File pdfFile = temp.toFile();

            ContratoSocialService.ResultadoValidacao resultado = contratoSocialService.validarContratoSocial(pdfFile);
            Files.deleteIfExists(temp);

            return ResponseEntity.ok(resultado);
        } catch (IOException e) {
            return ResponseEntity.internalServerError().body(new Dtos.ErroResponse("Erro interno: " + e.getMessage()));
        }
    }
}
