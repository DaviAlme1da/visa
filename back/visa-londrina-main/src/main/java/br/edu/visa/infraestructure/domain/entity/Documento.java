package br.edu.visa.infraestructure.domain.entity;

import java.time.LocalDateTime;

public class Documento {

    private Long id;
    private TipoDocumento tipo;
    private String nomeArquivo;
    private StatusDocumento status;
    private String observacao;
    private LocalDateTime enviadoEm;

    public Documento(TipoDocumento tipo, String nomeArquivo) {
        this.tipo = tipo;
        this.nomeArquivo = nomeArquivo;
        this.status = StatusDocumento.PENDENTE;
        this.enviadoEm = LocalDateTime.now();
    }

    public void aprovar() {
        this.status = StatusDocumento.APROVADO;
    }

    public void reprovar(String motivo) {
        this.status = StatusDocumento.REPROVADO;
        this.observacao = motivo;
    }

    public void marcarComAlerta(String alerta) {
        this.status = StatusDocumento.COM_ALERTAS;
        this.observacao = alerta;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public TipoDocumento getTipo() {
        return tipo;
    }

    public String getNomeArquivo() {
        return nomeArquivo;
    }

    public StatusDocumento getStatus() {
        return status;
    }

    public void setStatus(StatusDocumento status) {
        this.status = status;
    }

    public String getObservacao() {
        return observacao;
    }

    public void setObservacao(String observacao) {
        this.observacao = observacao;
    }

    public LocalDateTime getEnviadoEm() {
        return enviadoEm;
    }
}
