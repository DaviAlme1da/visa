package br.edu.visa.infraestructure.domain.entity;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

public class Processo {

    private Long id;
    private String numeroCnpj;
    private String nomeEmpresa;
    private StatusProcesso status;
    private LocalDateTime criadoEm;
    private List<Documento> documentos;

    public Processo(String numeroCnpj, String nomeEmpresa) {
        this.numeroCnpj = numeroCnpj;
        this.nomeEmpresa = nomeEmpresa;
        this.status = StatusProcesso.AGUARDANDO_DOCUMENTOS;
        this.criadoEm = LocalDateTime.now();
        this.documentos = new ArrayList<>();
    }

    public void adicionarDocumento(Documento documento) {
        this.documentos.add(documento);
        atualizarStatus();
    }

    private void atualizarStatus() {
        boolean temContrato = documentos.stream().anyMatch(d -> d.getTipo() == TipoDocumento.CONTRATO_SOCIAL);
        boolean temAlvara = documentos.stream().anyMatch(d -> d.getTipo() == TipoDocumento.ALVARA_SANITARIO);
        boolean temLicenca = documentos.stream().anyMatch(d -> d.getTipo() == TipoDocumento.LICENCA_FUNCIONAMENTO);

        if (temContrato && temAlvara && temLicenca) {
            this.status = StatusProcesso.EM_ANALISE;
        }
    }
    
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNumeroCnpj() {
        return numeroCnpj;
    }

    public String getNomeEmpresa() {
        return nomeEmpresa;
    }

    public StatusProcesso getStatus() {
        return status;
    }

    public void setStatus(StatusProcesso status) {
        this.status = status;
    }

    public LocalDateTime getCriadoEm() {
        return criadoEm;
    }

    public List<Documento> getDocumentos() {
        return documentos;
    }
}
