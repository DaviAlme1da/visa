package br.edu.visa.infraestructure.application.dto;

import br.edu.visa.infraestructure.domain.entity.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.time.LocalDateTime;
import java.util.List;

public class Dtos {

    public record CriarProcessoRequest(
        @NotBlank(message = "CNPJ é obrigatório")
        @Pattern(regexp = "\\d{14}", message = "CNPJ deve ter 14 dígitos (só números)")
        String cnpj,

        @NotBlank(message = "Nome da empresa é obrigatório")
        String nomeEmpresa
    ) {}

    public record ProcessoResponse(
        Long id,
        String cnpj,
        String nomeEmpresa,
        String status,
        LocalDateTime criadoEm,
        int totalDocumentos
    ) {
        public static ProcessoResponse de(Processo p) {
            return new ProcessoResponse(
                p.getId(),
                p.getNumeroCnpj(),
                p.getNomeEmpresa(),
                p.getStatus().name(),
                p.getCriadoEm(),
                p.getDocumentos().size()
            );
        }
    }

    public record DocumentoResponse(
        Long id,
        String tipo,
        String nomeArquivo,
        String status,
        String observacao,
        LocalDateTime enviadoEm
    ) {
        public static DocumentoResponse de(Documento d) {
            return new DocumentoResponse(
                d.getId(),
                d.getTipo().name(),
                d.getNomeArquivo(),
                d.getStatus().name(),
                d.getObservacao(),
                d.getEnviadoEm()
            );
        }
    }

    public record ErroResponse(String mensagem) {}

    public record ListaProcessosResponse(List<ProcessoResponse> processos, int total) {}
}
