package br.edu.visa.infraestructure.domain.repository;

import br.edu.visa.infraestructure.domain.entity.Documento;

import java.util.List;
import java.util.Optional;

public interface DocumentoRepository {

    Documento salvar(Documento documento, Long processoId);

    Optional<Documento> buscarPorId(Long id);

    List<Documento> listarPorProcesso(Long processoId);
}
