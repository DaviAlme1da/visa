package br.edu.visa.infraestructure.infraestructure.persistence.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import br.edu.visa.infraestructure.infraestructure.persistence.entity.ProcessoJpa;

public interface ProcessoJpaRepository extends JpaRepository<ProcessoJpa, Long> {
    Optional<ProcessoJpa> findByNumeroCnpj(String numeroCnpj);
}
