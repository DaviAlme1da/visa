package br.edu.visa.infraestructure.infraestructure.persistence.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import br.edu.visa.infraestructure.infraestructure.persistence.entity.DocumentoJpa;

public interface DocumentoJpaRepository extends JpaRepository<DocumentoJpa, Long> {
    List<DocumentoJpa> findByProcessoId(Long processoId);
}
