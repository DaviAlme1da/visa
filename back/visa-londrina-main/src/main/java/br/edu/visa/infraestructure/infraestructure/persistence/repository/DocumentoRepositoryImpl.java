package br.edu.visa.infraestructure.infraestructure.persistence.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Component;

import br.edu.visa.infraestructure.domain.entity.Documento;
import br.edu.visa.infraestructure.domain.repository.DocumentoRepository;
import br.edu.visa.infraestructure.infraestructure.persistence.entity.DocumentoJpa;
import br.edu.visa.infraestructure.infraestructure.persistence.entity.ProcessoJpa;
import br.edu.visa.infraestructure.infraestructure.persistence.mapper.ProcessoMapper;

@Component
public class DocumentoRepositoryImpl implements DocumentoRepository {

    private final DocumentoJpaRepository documentoJpaRepository;
    private final ProcessoJpaRepository processoJpaRepository;
    private final ProcessoMapper mapper;

    public DocumentoRepositoryImpl(DocumentoJpaRepository documentoJpaRepository,
            ProcessoJpaRepository processoJpaRepository,
            ProcessoMapper mapper) {
        this.documentoJpaRepository = documentoJpaRepository;
        this.processoJpaRepository = processoJpaRepository;
        this.mapper = mapper;
    }

    @Override
    public Documento salvar(Documento documento, Long processoId) {
        ProcessoJpa processoJpa = processoJpaRepository.findById(processoId)
                .orElseThrow(() -> new IllegalArgumentException("Processo não encontrado: " + processoId));

        DocumentoJpa jpa = mapper.documentoParaJpa(documento, processoJpa);
        DocumentoJpa salvo = documentoJpaRepository.save(jpa);
        return mapper.documentoParaDominio(salvo);
    }

    @Override
    public Optional<Documento> buscarPorId(Long id) {
        return documentoJpaRepository.findById(id).map(mapper::documentoParaDominio);
    }

    @Override
    public List<Documento> listarPorProcesso(Long processoId) {
        return documentoJpaRepository.findByProcessoId(processoId).stream()
                .map(mapper::documentoParaDominio)
                .toList();
    }
}
