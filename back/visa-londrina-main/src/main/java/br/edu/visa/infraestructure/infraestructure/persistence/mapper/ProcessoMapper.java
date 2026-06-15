package br.edu.visa.infraestructure.infraestructure.persistence.mapper;

import org.springframework.stereotype.Component;

import br.edu.visa.infraestructure.domain.entity.Documento;
import br.edu.visa.infraestructure.domain.entity.Processo;
import br.edu.visa.infraestructure.infraestructure.persistence.entity.DocumentoJpa;
import br.edu.visa.infraestructure.infraestructure.persistence.entity.ProcessoJpa;

@Component
public class ProcessoMapper {

    public ProcessoJpa paraJpa(Processo processo) {
        ProcessoJpa jpa = new ProcessoJpa();
        jpa.setId(processo.getId());
        jpa.setNumeroCnpj(processo.getNumeroCnpj());
        jpa.setNomeEmpresa(processo.getNomeEmpresa());
        jpa.setStatus(processo.getStatus());
        jpa.setCriadoEm(processo.getCriadoEm());
        return jpa;
    }

    public Processo paraDominio(ProcessoJpa jpa) {
        Processo processo = new Processo(jpa.getNumeroCnpj(), jpa.getNomeEmpresa());
        processo.setId(jpa.getId());
        processo.setStatus(jpa.getStatus());

        if (jpa.getDocumentos() != null) {
            jpa.getDocumentos().forEach(docJpa ->
                processo.getDocumentos().add(documentoParaDominio(docJpa))
            );
        }

        return processo;
    }

    public DocumentoJpa documentoParaJpa(Documento documento, ProcessoJpa processoJpa) {
        DocumentoJpa jpa = new DocumentoJpa();
        jpa.setId(documento.getId());
        jpa.setTipo(documento.getTipo());
        jpa.setNomeArquivo(documento.getNomeArquivo());
        jpa.setStatus(documento.getStatus());
        jpa.setObservacao(documento.getObservacao());
        jpa.setEnviadoEm(documento.getEnviadoEm());
        jpa.setProcesso(processoJpa);
        return jpa;
    }

    public Documento documentoParaDominio(DocumentoJpa jpa) {
        Documento doc = new Documento(jpa.getTipo(), jpa.getNomeArquivo());
        doc.setId(jpa.getId());
        doc.setStatus(jpa.getStatus());
        doc.setObservacao(jpa.getObservacao());
        return doc;
    }
}
